<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref, shallowRef, useTemplateRef, watch } from 'vue';
import type { ExtraNote, NoteMark, Tab } from '../../../domain/engine/contract.ts';
import { noteAt, pixelsPerSecond, type Span } from '../../../domain/tabLayout.ts';
import { drawTab } from '../../canvas/drawTab.ts';
import { fretWidthFor, geometryOf, spacingFor, stringAt, timeAt, type Geometry } from '../../canvas/geometry.ts';
import { readTheme, type Theme } from '../../canvas/theme.ts';

const props = defineProps<{
    tab: Tab;
    now: number;
    loop: Span | null;
    selected: number | null;
    marks: ReadonlyMap<number, NoteMark>;
    extras: readonly ExtraNote[];
    label: string;
}>();
const emit = defineEmits<{ pick: [index: number | null]; seek: [time: number]; keydown: [event: KeyboardEvent] }>();

const DRAG_PIXELS = 6;
const FINGER_SHARE = 0.55;

const canvas = useTemplateRef<HTMLCanvasElement>('canvas');
const width = ref(0);
const theme = shallowRef<Theme | null>(null);
const scale = computed(() => pixelsPerSecond(props.tab.notes, fretWidthFor(spacingFor(width.value))));
const geometry = computed<Geometry>(() => geometryOf(width.value, props.tab.tuning.length, scale.value));

let frame = 0;
let grip: { x: number; now: number; dragging: boolean } | null = null;

function draw(): void {
    frame = 0;
    const context = canvas.value?.getContext('2d');
    if (!canvas.value || !context || !theme.value || width.value === 0) return;
    const ratio = window.devicePixelRatio;
    const [pixelWidth, pixelHeight] = [Math.round(width.value * ratio), Math.round(geometry.value.height * ratio)];
    if (canvas.value.width !== pixelWidth || canvas.value.height !== pixelHeight) {
        canvas.value.width = pixelWidth;
        canvas.value.height = pixelHeight;
    }
    context.setTransform(ratio, 0, 0, ratio, 0, 0);
    drawTab(context, theme.value, geometry.value, props);
}

const redraw = (): void => { frame ||= requestAnimationFrame(draw); };

function press(event: PointerEvent): void {
    grip = { x: event.clientX, now: props.now, dragging: false };
    canvas.value?.setPointerCapture(event.pointerId);
}

function drag(event: PointerEvent): void {
    if (!grip) return;
    const moved = event.clientX - grip.x;
    grip.dragging ||= Math.abs(moved) > DRAG_PIXELS;
    if (grip.dragging) emit('seek', grip.now - moved / scale.value);
}

function release(event: PointerEvent): void {
    const held = grip;
    grip = null;
    if (!held || held.dragging) return;
    const time = timeAt(geometry.value, props.now, event.offsetX);
    const index = noteAt(props.tab.notes, stringAt(geometry.value, event.offsetY), time, (geometry.value.spacing * FINGER_SHARE) / scale.value);
    emit('pick', index === -1 ? null : index);
    if (index === -1) emit('seek', time);
}

const observer = new ResizeObserver(([entry]) => { width.value = Math.round(entry?.contentRect.width ?? 0); });

onMounted(() => {
    if (!canvas.value) return;
    theme.value = readTheme(canvas.value);
    observer.observe(canvas.value);
    void document.fonts.ready.then(redraw);
});
onBeforeUnmount(() => {
    observer.disconnect();
    cancelAnimationFrame(frame);
});
watch([() => ({ ...props }), width], redraw);
</script>

<template>
    <canvas
        ref="canvas"
        class="staff"
        role="application"
        tabindex="0"
        :aria-label="label"
        :style="{ height: `${geometry.height / 16}rem` }"
        @pointerdown="press"
        @pointermove="drag"
        @pointerup="release"
        @pointercancel="grip = null"
        @keydown="$emit('keydown', $event)"
    />
</template>

<style scoped>
.staff { display: block; width: 100%; touch-action: pan-y; cursor: grab; }
.staff:active { cursor: grabbing; }
</style>
