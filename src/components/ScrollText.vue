<script setup>
    import { computed, ref, watch, onUnmounted } from 'vue'

    // Shows a text in one line. If it is too long for the available width, it is truncated
    // or (scroll = true) moves through the line as a ticker.
    defineProps({
        text: [String, Number],
        scroll: { type: Boolean, default: false },
        divider: { type: String, default: '•' }
    })

    // speed (px/s)
    const speed = 30

    const box = ref(null)
    const content = ref(null)
    const separator = ref(null)

    const boxWidth = ref(0)
    const textWidth = ref(0)
    const separatorWidth = ref(0)

    let observer = null

    const isTooLong = computed(() => {
        return textWidth.value > boxWidth.value + 1
    })

    const style = computed(() => {
        const distance = textWidth.value + separatorWidth.value

        // the text rests for the first 15% of the time, see keyframes
        return {
            '--fa-scroll-distance': -distance + 'px',
            '--fa-scroll-duration': (distance / speed / 0.85).toFixed(1) + 's'
        }
    })

    function measure() {
        if(!box.value || !content.value) return

        boxWidth.value = box.value.clientWidth
        textWidth.value = content.value.offsetWidth
        separatorWidth.value = separator.value ? separator.value.offsetWidth : 0
    }

    // the content only exists if scroll is active
    watch(content, (el) => {
        if(observer) observer.disconnect()
        observer = null

        if(!el) return

        measure()

        if(window.ResizeObserver) {
            observer = new ResizeObserver(measure)
            observer.observe(box.value)
            observer.observe(el)
        }
    }, { flush: 'post' })

    onUnmounted(() => {
        if(observer) observer.disconnect()
    })
</script>

<template>
    <span ref="box" class="fa-scroll-text" :class="{ 'fa-scroll-text-scroll': scroll, 'fa-scroll-text-active': scroll && isTooLong }">
        <span v-if="scroll" class="fa-scroll-text-move" :style="style">
            <span ref="content" class="fa-scroll-text-content">{{ text }}</span>
            <span class="fa-scroll-text-copy" aria-hidden="true"><span ref="separator" class="fa-scroll-text-divider">{{ divider }}</span>{{ text }}</span>
        </span>
        <template v-else>{{ text }}</template>
    </span>
</template>

<style scoped>
    .fa-scroll-text {
        display: block;
        position: relative;
        min-width: 0;
        overflow: hidden;
        text-overflow: ellipsis;
        white-space: nowrap;
    }

    /* a scrolling text makes room for the other columns */
    .fa-scroll-text-scroll {
        flex-shrink: 1000;
    }

    /* same distance to the next column as on the left side */
    .fa-scroll-text-active {
        margin-right: 8px;
        text-overflow: clip;
    }

    .fa-scroll-text-move,
    .fa-scroll-text-content {
        display: inline-block;
        white-space: nowrap;
    }

    .fa-scroll-text-move {
        position: relative;
        vertical-align: top;
    }

    /* absolute, so the copy does not take space from the other columns */
    .fa-scroll-text-copy {
        position: absolute;
        top: 0;
        left: 100%;
        white-space: nowrap;
        visibility: hidden;
    }

    .fa-scroll-text-active .fa-scroll-text-copy {
        visibility: visible;
    }

    /* between the end and the repeated start of the text */
    .fa-scroll-text-divider {
        display: inline-block;
        padding: 0 20px;
    }

    .fa-scroll-text-active .fa-scroll-text-move {
        animation: fa-scroll-text var(--fa-scroll-duration) linear infinite;
    }

    @keyframes fa-scroll-text {
        0%, 15% { transform: translateX(0); }
        100% { transform: translateX(var(--fa-scroll-distance)); }
    }
</style>
