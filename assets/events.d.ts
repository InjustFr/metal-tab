interface DocumentEventMap {
    'vue:before-mount': CustomEvent<{ app: import('vue').App }>;
}
