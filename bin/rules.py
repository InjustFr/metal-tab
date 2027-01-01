#!/usr/bin/env python3
import fnmatch
import json
import os
import re
import subprocess
import sys

STYLED = (".css", ".scss", ".vue")
MARKUP = (".vue", ".twig", ".html")
SCRIPTS = (".js", ".ts", ".vue")
COMMENT = {
    ".js": r"\s*(//|/\*)",
    ".ts": r"\s*(//|/\*)",
    ".css": r"\s*/\*",
    ".vue": r"\s*(//|/\*|<!--)",
    ".php": r"\s*//",
}
HEX = re.compile(r"(^\s*[\w-]+\(|:\s)[^;{}]*(?<!url\()#([0-9a-fA-F]{8}|[0-9a-fA-F]{6}|[0-9a-fA-F]{3,4})(?=[\s;,)]|$)")
TEST_FILE = re.compile(r"\.(test|spec)\.|(^|/)tests?/|/mock")
MAX_LINES = {"src/": {".php": 300}, "tests/": {".php": 300, ".py": 300}, "assets/": {".vue": 250, ".js": 150, ".ts": 150}}
MAX_HANDLER_LINES = 120
MAX_PARAMS = 7
MAX_PUBLIC_METHODS = 5
REFUSAL_CLASS = re.compile(r"^(abstract |final )?(?:readonly )?class (\w+)", re.M)
REFUSAL_NAMED = re.compile(r"\bnew\s+(?:[\w\\]*\\)?(\w+)|\b(\w+)::class\b|\bcatch\s*\(([^)$]*)")
ENV_PROCESSORS = r"%env\(([^)]*)\)%"
ENV_AUTOWIRE = r"#\[Autowire\(\s*env:\s*'([^']+)'"
PACKAGE_ENV = {
    "mossyleaf-studio/sign-in-bundle": (
        "OIDC_CLIENT_ID", "OIDC_CLIENT_SECRET", "OIDC_AUTHORIZE_URL", "OIDC_TOKEN_URL", "OIDC_USERINFO_URL", "OIDC_LOGOUT_URL",
    ),
}
ENTRYPOINT = "docker/php/docker-entrypoint.sh"


def matches(path, globs):
    return any(fnmatch.fnmatch(path, glob) for glob in globs)


def is_test(path):
    return bool(TEST_FILE.search(path))


def ext(path):
    return os.path.splitext(path)[1]


def line_of(text, offset):
    return text.count("\n", 0, offset) + 1


def layer(names):
    return re.compile("src/[^/]+/(?:%s)/" % names)


def styles(path, text):
    inside = path.endswith((".css", ".scss"))
    for number, line in enumerate(text.split("\n"), 1):
        if not inside and re.match(r"\s*<style\b", line):
            inside = True
            line = line.split(">", 1)[-1]
        yield number, line if inside else ""
        if inside and "</style>" in line:
            inside = False


def rule_layers(path, text, config):
    if not path.endswith(STYLED):
        return
    for number, line in enumerate(text.split("\n"), 1):
        if re.search(r"(?<![\w-])z-index:\s*\d{2,}", line):
            yield number, "use a named layer, var(--z-...), not a z-index number"


def rule_colours(path, text, config):
    if not path.endswith(STYLED) or is_test(path):
        return
    for number, line in styles(path, text):
        if HEX.search(re.sub(r"--[\w-]+:[^;]*;?|/\*.*?(\*/|$)", "", line)):
            yield number, "take the colour from a token, var(--...), not a hex value"


def rule_icons(path, text, config):
    if not path.endswith(MARKUP) or is_test(path):
        return
    for number, line in enumerate(text.split("\n"), 1):
        if re.search(r"<svg[\s>]", line):
            yield number, "use an icon of the library, not a drawn svg"


def rule_search(path, text, config):
    if not path.endswith(SCRIPTS) or is_test(path):
        return
    for match in re.finditer(r"toLowerCase\(\)\s*\.(includes|indexOf|startsWith)\(", text):
        yield text.count("\n", 0, match.start()) + 1, "this search misses accents: fold both sides first"


def rule_rows(path, text, config):
    if not path.endswith(".vue") or is_test(path):
        return
    for tag in re.finditer(r"<(?:button|a|h[1-6]|span|strong|p|div)\b(?:[^>\"]|\"[^\"]*\")*>", text):
        name = re.search(r'(?<![:\w-])class="(?:[^"]*[\s_-])?((?:[\w-]+__)?(?:title|name))(?=[\s"])[^"]*"', tag.group(0))
        if not name or not re.search(r"(@click|onclick)\b", tag.group(0)):
            continue
        if re.search(r"(title|name)::after\s*\{[^}]*inset:\s*0", text):
            continue
        yield text.count("\n", 0, tag.start()) + 1, "make the whole row clickable, not only its title"


def rule_native_controls(path, text, config):
    if not path.endswith(".vue"):
        return
    for match in re.finditer(r"<select\b|<input\b[^>]*\btype\s*=\s*[\"']?(checkbox|radio|date|number)\b", text, re.I):
        yield text.count("\n", 0, match.start()) + 1, "use a Reka-based Base component, not a native select or specialized input"


def rule_phpstan_suppression(path, text, config):
    if not path.endswith(".php"):
        return
    for match in re.finditer(r"@?phpstan-ignore", text):
        yield text.count("\n", 0, match.start()) + 1, "fix the type error, or list the ignore in phpstan.dist.neon, never inline"


def rule_json_decode(path, text, config):
    if not path.endswith(".php") or not path.startswith("src/") or layer("Infrastructure|Presentation").match(path):
        return
    for match in re.finditer(r"\bjson_decode\s*\(", text):
        yield text.count("\n", 0, match.start()) + 1, "decode JSON in Infrastructure or Presentation, not in Domain or Application"


PER_FILE = {
    "native-controls": rule_native_controls,
    "phpstan-suppression": rule_phpstan_suppression,
    "json-decode": rule_json_decode,
    "layers": rule_layers,
    "colours": rule_colours,
    "icons": rule_icons,
    "search": rule_search,
    "rows": rule_rows,
}


def rule_comments(files, config):
    allowed = config.get("comments", {})
    counts = {}
    for path, text in files:
        kind = ext(path)
        if kind in allowed:
            counts[kind] = counts.get(kind, 0) + sum(bool(re.match(COMMENT[kind], line)) for line in text.split("\n"))
    for kind, limit in allowed.items():
        if counts.get(kind, 0) > limit:
            yield "rules.json", 1, "%d comment lines in %s files, %d allowed: delete the new ones" % (
                counts[kind], kind, limit
            )


def jobs_of(text):
    body = re.split(r"^jobs:\s*$", text, maxsplit=1, flags=re.M)
    if len(body) < 2:
        return
    start = text.index(body[1])
    heads = list(re.finditer(r"^  ([\w-]+):\s*$", body[1], re.M))
    for head, following in zip(heads, heads[1:] + [None]):
        block = body[1][head.end():following.start() if following else None]
        yield head.group(1), text.count("\n", 0, start + head.start()) + 1, block


def rule_ci(root):
    folder = os.path.join(root, ".github/workflows")
    for name in sorted(os.listdir(folder)) if os.path.isdir(folder) else []:
        path = os.path.join(".github/workflows", name)
        for job, number, block in jobs_of(read_text(root, path)):
            if not re.search(r"^    timeout-minutes:", block, re.M):
                yield path, number, "job %s has no timeout-minutes: give it a time limit" % job


def keys_of(value, prefix=""):
    if not isinstance(value, dict):
        return {prefix}
    return set().union(set(), *(keys_of(child, prefix + "." + name if prefix else name) for name, child in value.items()))


def rule_translations(root):
    base = "assets/vue/i18n"
    languages = sorted(name for name in os.listdir(os.path.join(root, base)) if os.path.isdir(os.path.join(root, base, name))) if os.path.isdir(os.path.join(root, base)) else []
    namespaces = sorted({name for language in languages for name in os.listdir(os.path.join(root, base, language)) if name.endswith(".json")})
    for namespace in namespaces:
        keys = {}
        for language in languages:
            path = os.path.join(base, language, namespace)
            if os.path.isfile(os.path.join(root, path)):
                with open(os.path.join(root, path), encoding="utf-8") as handle:
                    keys[language] = keys_of(json.load(handle))
            else:
                yield path, 1, "%s is missing in %s" % (namespace, language)
        every = set().union(*keys.values()) if keys else set()
        for language, present in keys.items():
            for key in sorted(every - present):
                yield os.path.join(base, language, namespace), 1, "%s is missing in %s" % (key, language)


def read_text(root, path):
    if not os.path.isfile(os.path.join(root, path)):
        return ""
    with open(os.path.join(root, path), encoding="utf-8") as handle:
        return handle.read()


PHP_TYPE = re.compile(r"^[ \t]*(?:(?:final|abstract|readonly)\s+)*(class|interface|trait|enum)\s+(\w+)([^{;]*)\{", re.M)
PHP_IMPORT = re.compile(r"^use\s+([\w\\]+)(?:\s+as\s+(\w+))?\s*;", re.M)
PHP_TRAIT_USE = re.compile(r"^[ \t]+use\s+([\w\\]+(?:\s*,\s*[\w\\]+)*)\s*[;{]", re.M)
PHP_PARENTS = re.compile(r"\b(?:extends|implements)\s+([\w\\]+(?:\s*,\s*[\w\\]+)*)")
PHP_METHODS = re.compile(r"\bfunction\s+&?\s*(\w+)\s*\(")
PHP_CONSTANTS = re.compile(r"\bconst\s+(?:[?\w\\|&()]+\s+)?(\w+)\s*=")
PHP_CASES = re.compile(r"^[ \t]*case\s+(\w+)\s*(?:=[^;:]*)?;", re.M)
PHP_PROPERTIES = re.compile(
    r"\b(?:(?:public|protected|private|readonly|static|final|abstract)(?:\(set\))?\s+)+(?:[?\w\\|&()]+\s+)?(\$\w+)"
)
DOC_MEMBER = re.compile(r"(?<![\w$])([A-Za-z_]\w*)::(\$?[A-Za-z_]\w*)(?![\w*])")
DOC_TEST_FILE = re.compile(r"(?<![\w.*…/-])(?:[\w.*…-]+/)*(?:[\w*][\w.*-]*\.(?:spec|test)\.[jt]s|[A-Z*][\w*]*Test(?:\.php)?)(?![\w-])")


def php_classes(sources):
    classes = {}
    for _, text in sources:
        imports = {alias or name.rsplit("\\", 1)[-1]: name for name, alias in PHP_IMPORT.findall(text)}
        found = list(PHP_TYPE.finditer(text))
        for match, following in zip(found, found[1:] + [None]):
            kind, name, header = match.groups()
            body = text[match.end():following.start() if following else len(text)]
            members = {member for pattern in (PHP_METHODS, PHP_CONSTANTS, PHP_CASES, PHP_PROPERTIES) for member in pattern.findall(body)}
            if kind == "enum":
                members |= {"cases", "from", "tryFrom"}
            written = PHP_PARENTS.findall(header) + PHP_TRAIT_USE.findall(body)
            parents = [imports.get(parent.strip(), parent.strip()) for group in written for parent in group.split(",")]
            classes.setdefault(name, []).append((members, parents))
    return classes


def has_member(classes, name, member, seen):
    seen.add(name)
    inherited = False
    for members, parents in classes[name]:
        if member in members:
            return True
        for parent in parents:
            namespace, separator, short = parent.rpartition("\\")
            if short not in classes or (separator and not namespace.lstrip("\\").startswith("App")):
                inherited = None
            elif short not in seen:
                found = has_member(classes, short, member, seen)
                if found:
                    return True
                if found is None:
                    inherited = None
    return inherited


def files_under(root, folder, suffixes):
    for parent, folders, names in os.walk(os.path.join(root, folder)):
        folders[:] = sorted(name for name in folders if name != "node_modules")
        for name in sorted(names):
            if name.endswith(suffixes):
                yield os.path.relpath(os.path.join(parent, name), root).replace(os.sep, "/")


def test_file_exists(written, paths, classes):
    pattern = written.replace("…", "*")
    if pattern.endswith("Test"):
        if "/" not in pattern and pattern in classes:
            return True
        pattern += ".php"
    if "/" not in pattern:
        paths = [path.rsplit("/", 1)[-1] for path in paths]
    return any(fnmatch.fnmatchcase(path, pattern) for path in paths)


def rule_docs_references(root, files, config):
    sources = [(path, text) for path, text in files if path.startswith(("src/", "tests/")) and path.endswith(".php")]
    sources += [(path, read_text(root, path)) for path in files_under(root, "fixtures", (".php",))]
    classes = php_classes(sources)
    in_src = php_classes([source for source in sources if source[0].startswith("src/")])
    tests = [path for path, _ in sources if path.startswith("tests/")]
    specs = [path for folder in ("e2e", "assets") for path in files_under(root, folder, (".js", ".ts"))]
    for page in files_under(root, "docs", (".md",)):
        for number, line in enumerate(read_text(root, page).split("\n"), 1):
            for match in DOC_MEMBER.finditer(line):
                name, member = match.groups()
                if name not in classes or member == "class" or has_member(classes, name, member, set()) is not False:
                    continue
                owners = sorted(owner for owner, found in in_src.items() if any(member in members for members, _ in found))
                elsewhere = ": %s is declared by %s" % (member, ", ".join(owners)) if owners else ""
                yield page, number, "`%s`: %s has no such member%s" % (match.group(0), name, elsewhere)
            for match in DOC_TEST_FILE.finditer(line):
                written = match.group(0)
                if not test_file_exists(written, tests if written.endswith(("Test", ".php")) else specs, classes):
                    yield page, number, "`%s`: no such test file" % written


def rule_stale_allow(files, config, rules):
    for name, globs in config.get("allow", {}).items():
        if name not in rules:
            continue
        for glob in globs:
            covered = ((path, text) for path, text in files if fnmatch.fnmatch(path, glob))
            if not any(True for path, text in covered for _ in rules[name](path, text, config)):
                yield "rules.json", 1, "%s no longer needs its exception to %s: remove it" % (glob, name)


def default_limit(path, config):
    if path.endswith("Handler.php") and layer("Application").match(path):
        return MAX_HANDLER_LINES
    return next((limits.get(ext(path)) for folder, limits in MAX_LINES.items() if path.startswith(folder)), None)


def rule_file_size(root, files, config):
    limits = dict(config["fileLimits"])
    texts = dict(files)
    for path in [*files_under(root, "tests", (".py",)), *limits]:
        if path not in texts and os.path.isfile(os.path.join(root, path)):
            texts[path] = read_text(root, path)
    for path, text in texts.items():
        lines = len(text.splitlines())
        limit, default = limits.get(path), default_limit(path, config)
        if limit is None:
            if default and lines > default:
                yield path, 1, "%d lines, %d allowed: split it" % (lines, default)
        elif default and path.startswith("tests/") and lines <= default:
            yield "rules.json", 1, "%s has %d lines, %d allowed: remove its fileLimits entry" % (path, lines, default)
        elif lines < limit:
            yield "rules.json", 1, "%s has %d lines: lower its fileLimits entry from %d" % (path, lines, limit)
    for path in limits:
        if path not in texts:
            yield "rules.json", 1, "%s is gone: remove its fileLimits entry" % path


def closing(text, start, pair="()"):
    depth, end = 1, start
    while depth and end < len(text):
        depth += {pair[0]: 1, pair[1]: -1}.get(text[end], 0)
        end += 1
    return end


def signatures(text):
    for match in re.finditer(r"\bfunction\s+(\w+)\s*\(", text):
        end = closing(text, match.end())
        yield match.group(1), line_of(text, match.start()), text[match.end():end - 1]


def methods(text, signed=False):
    for match in re.finditer(r"\bfunction\s+(\w+)\s*\(", text):
        tail = re.compile(r"[^{;]*([{;])").match(text, closing(text, match.end()))
        if tail and tail.group(1) == "{":
            start = match.start() if signed else tail.end()
            yield match.group(1), start, text[start:closing(text, tail.end(), "{}") - 1]


def counted(name, signature):
    if name == "__construct" and re.search(r"\b(public|protected|private)\b", signature):
        return len(re.findall(r"\bprivate\b(?:\s+readonly)?\s+[^$,]*\$\w+", signature)), "injected services"
    return len(re.findall(r"\$\w+", signature)), "parameters"


def rule_params(root, files, config):
    limits = dict(config["paramLimits"])
    for path, text in files:
        if not path.startswith("src/") or not path.endswith(".php"):
            continue
        for name, number, signature in signatures(text):
            key = "%s::%s" % (path, name)
            count, what = counted(name, signature)
            limit = limits.pop(key, None)
            if limit is None and count > MAX_PARAMS:
                yield path, number, "%d %s, %d allowed: split the class or group them in a value object" % (count, what, MAX_PARAMS)
            elif limit is not None and count > limit:
                yield path, number, "%d %s, the ratchet allows %d: split the class or group them in a value object, never raise the entry" % (count, what, limit)
            elif limit is not None and count < limit:
                yield "rules.json", 1, "%s has %d %s: lower its paramLimits entry from %d" % (key, count, what, limit)
    for key in limits:
        yield "rules.json", 1, "%s is gone: remove its paramLimits entry" % key


def public_methods(text):
    return [name for name in re.findall(r"\bpublic\s+(?:static\s+)?function\s+(\w+)", text) if name not in ("__construct", "__invoke")]


def rule_public_methods(root, files, config):
    limits = dict(config["publicMethodLimits"])
    application = layer("Application")
    for path, text in files:
        if not application.match(path) or not path.endswith(".php") or path.endswith("Handler.php"):
            continue
        count = len(public_methods(text))
        limit = limits.pop(path, {}).get("max")
        if limit is None and count > MAX_PUBLIC_METHODS:
            yield path, 1, "%d public methods, %d allowed: a service answers one question, split it" % (count, MAX_PUBLIC_METHODS)
        elif limit is not None and count > limit:
            yield path, 1, "%d public methods, the ratchet allows %d: split the service, never raise the entry" % (count, limit)
        elif limit is not None and count < limit:
            yield "rules.json", 1, "%s has %d public methods: lower its publicMethodLimits entry from %d" % (path, count, limit)
    for path in limits:
        yield "rules.json", 1, "%s is gone: remove its publicMethodLimits entry" % path


def refusals(files, config):
    exception = re.compile(layer("Domain").pattern + r"(?:[^/]+/)*Exception/.+\.php$")
    for path, text in files:
        found = REFUSAL_CLASS.search(text) if exception.match(path) else None
        if found:
            yield found.group(2), path, found.group(1) == "abstract "


def named_classes(text):
    for match in REFUSAL_NAMED.finditer(text):
        for name in re.findall(r"\w+", match.group(match.lastindex)):
            yield name, match.start()


def rule_refusal_proven(root, files, config):
    concrete = {name: path for name, path, abstract in refusals(files, config) if not abstract}
    proven = {name for path, text in files if path.startswith("tests/Unit/") for name, _ in named_classes(text)}
    allowed = dict(config["unprovenRefusals"])
    for name, path in sorted(concrete.items()):
        if name not in proven and name not in allowed:
            yield path, 1, "%s is asserted by no test of tests/Unit: add one on the object that throws it" % name
    for name, entry in allowed.items():
        if name not in concrete or name in proven:
            yield "rules.json", 1, "%s no longer needs its unprovenRefusals entry: remove it" % name
        elif not entry.get("reason") or name not in {found for found, _ in named_classes(read_text(root, entry.get("test", "")))}:
            yield "rules.json", 1, "unprovenRefusals %s needs a reason and a test file that names it: add both" % name


def rule_precise_refusal(root, files, config):
    abstract = {name for name, _, is_abstract in refusals(files, config) if is_abstract}
    for path, text in files:
        if not path.startswith("tests/") or not path.endswith("Test.php"):
            continue
        for name, offset in named_classes(text):
            if name in abstract:
                yield path, line_of(text, offset), "%s is abstract, any refusal of its family passes: expect the concrete exception" % name


def config_texts(root):
    for path in files_under(root, "config", (".yaml", ".php")):
        yield path, read_text(root, path)


def env_reads(root, files):
    sources = [(path, text) for path, text in files if path.startswith("src/") and path.endswith(".php")]
    for path, text in list(config_texts(root)) + sources:
        for pattern in (ENV_PROCESSORS, ENV_AUTOWIRE):
            for match in re.finditer(pattern, text):
                *processors, name = match.group(1).split(":")
                yield path, line_of(text, match.start()), name, "default" in processors
    composer = read_text(root, "composer.json")
    for package, names in PACKAGE_ENV.items():
        if '"%s":' % package in composer:
            for name in names:
                yield "composer.json", line_of(composer, composer.index('"%s":' % package)), name, False


def rule_deploy_env(root, files, config):
    reads = list(env_reads(root, files))
    required = {name for _, _, name, optional in reads if not optional}
    deployed = set(re.findall(r"^(\w+)=", read_text(root, "deploy/.env.dist"), re.M))
    outside = config["envOutsideDeploy"]
    for path, number, name, optional in reads:
        if not optional and name not in deployed and name not in outside:
            yield path, number, "%s is read here but deploy/.env.dist does not list it: add it there (empty for a secret) or to rules.json envOutsideDeploy with the reason prod does not need it" % name
    for name in sorted(set(outside) - {name for _, _, name, _ in reads}):
        yield "rules.json", 1, "%s is listed in envOutsideDeploy but nothing reads it: take it off the list" % name
    script = read_text(root, ENTRYPOINT)
    line = re.search(r'^\s*REQUIRED_ENV="([^"]*)"', script, re.M)
    named = set(line.group(1).split()) if line else set()
    for name in sorted((required & deployed) - named):
        yield ENTRYPOINT, line_of(script, line.start()) if line else 1, "%s is read by the app and listed in deploy/.env.dist: name it in REQUIRED_ENV so the production container refuses to start without it" % name


PER_REPO = {
    "file-size": rule_file_size,
    "params": rule_params,
    "public-methods": rule_public_methods,
    "refusal-proven": rule_refusal_proven,
    "precise-refusal": rule_precise_refusal,
    "deploy-env": rule_deploy_env,
}


def check(root):
    with open(os.path.join(root, "rules.json"), encoding="utf-8") as handle:
        config = json.load(handle)
    listed = subprocess.run(
        ["git", "ls-files", "-z", "-co", "--exclude-standard", "--"] + config["roots"],
        cwd=root, check=True, capture_output=True, text=True,
    ).stdout.split("\0")
    files = []
    for path in listed:
        if ext(path) in set(STYLED + MARKUP + SCRIPTS) | set(COMMENT) and os.path.isfile(os.path.join(root, path)):
            if not matches(path, config.get("ignore", [])):
                files.append((path, open(os.path.join(root, path), encoding="utf-8").read()))
    found = []
    for rule, scan in PER_FILE.items():
        allowed = config.get("allow", {}).get(rule, [])
        for path, text in files:
            if not matches(path, allowed):
                found += [(path, number, rule, why) for number, why in scan(path, text, config)]
    found += [(path, number, "comments", why) for path, number, why in rule_comments(files, config)]
    found += [(path, number, "ci", why) for path, number, why in rule_ci(root)]
    found += [(path, number, "translations", why) for path, number, why in rule_translations(root)]
    found += [(path, number, "docs-references", why) for path, number, why in rule_docs_references(root, files, config)]
    found += [(path, number, "stale-exception", why) for path, number, why in rule_stale_allow(files, config, PER_FILE)]
    for rule, scan in PER_REPO.items():
        found += [(path, number, rule, why) for path, number, why in scan(root, files, config)]
    return found


if __name__ == "__main__":
    problems = check(sys.argv[1] if len(sys.argv) > 1 else ".")
    for path, number, rule, why in problems:
        print("%s:%d: [%s] %s" % (path, number, rule, why))
    print("rules: %s" % ("%d problems" % len(problems) if problems else "ok"))
    sys.exit(1 if problems else 0)
