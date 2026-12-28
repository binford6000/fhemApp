<script setup>
    import { computed, watch, ref, onMounted, onUnmounted } from 'vue'
    import { useFhemStore } from '@/stores/fhem'
    import { parseDuration, parseTimestamp, formatDuration, createPlayTime } from '@/composables/playTime'

    const props = defineProps({
        el: Object,
        iconmap: Array,
        devices: Object,
        height: String
    })

    const fhem = useFhemStore()

    const playTime = createPlayTime()

    const elapsed = ref(null)

    let timer = null

    const options = computed(() => {
        return fhem.handleDefs(props.el.progress, ['color', 'bar', 'remaining', 'format'], ['success', true, true, 'text-caption'])
    })

    const position = computed(() => {
        return parseDuration(fhem.handleDefs(props.el.position, ['position'], [null]).position)
    })

    const updated = computed(() => {
        return parseTimestamp(fhem.handleDefs(props.el.updated, ['updated'], [null]).updated)
    })

    const duration = computed(() => {
        return parseDuration(fhem.handleDefs(props.el.duration, ['duration'], [null]).duration) || null
    })

    const running = computed(() => {
        return fhem.handleDefs(props.el.running, ['running'], [false]).running === true
    })

    // no values at the moment, e.g. TV instead of a track: show placeholders and an empty bar
    const isEmpty = computed(() => {
        return !!props.el.duration && !duration.value && elapsed.value === null
    })

    const left = computed(() => {
        return elapsed.value === null ? '--:--' : formatDuration(elapsed.value)
    })

    const right = computed(() => {
        if(isEmpty.value) return '--:--'
        if(!duration.value) return ''
        if(!options.value.remaining || elapsed.value === null) return formatDuration(duration.value)

        // floor the elapsed time first, so both times always add up to the duration
        return '-' + formatDuration(Math.floor(duration.value) - Math.floor(elapsed.value))
    })

    const percent = computed(() => {
        return duration.value && elapsed.value !== null ? elapsed.value / duration.value * 100 : 0
    })

    function tick() {
        elapsed.value = playTime.elapsed(fhem.getServerTime(), duration.value)
    }

    // events of one update from FHEM are handled together
    watch([position, updated, duration, running], () => {
        playTime.update({ position: position.value, updated: updated.value, running: running.value, duration: duration.value, now: fhem.getServerTime() })
        tick()
    }, { immediate: true })

    onMounted(() => {
        timer = setInterval(() => {
            if(running.value) tick()
        }, 500)
    })

    onUnmounted(() => {
        clearInterval(timer)
    })
</script>

<template>
    <div class="fa-progress d-flex align-center mx-3" :class="options.format">
        <span>{{ left }}</span>
        <v-progress-linear v-if="options.bar && (duration || isEmpty)"
            class="mx-3"
            height="4"
            rounded
            :model-value="percent"
            :color="options.color">
        </v-progress-linear>
        <v-spacer v-else></v-spacer>
        <span>{{ right }}</span>
    </div>
</template>

<style scoped>
    .fa-progress {
        font-variant-numeric: tabular-nums;
        white-space: nowrap;
    }
</style>
