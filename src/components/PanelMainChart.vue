<script setup>
    import { ref, computed } from 'vue'
    import { useFhemStore } from '@/stores/fhem'    
    import { useTheme, useDisplay } from 'vuetify'
    import { useI18n } from 'vue-i18n'
    import VChart from 'vue-echarts'

    const props = defineProps({
        el: Object,
        iconmap: Array,
        devices: Array,
        height: String
    })

    const fhem = useFhemStore()
    const theme = useTheme()
    const { mobile } = useDisplay()
    const i18n = useI18n()

    const option = ref({})

    const chart = ref({
        from: null,
        to: null,
        fromMenu: false,
        toMenu: false,
        picked: false,
        loaded: false
    })

    const lookBackHours = 168

    let data = []

    const chartLocale = computed(() => {
        let lang = String(i18n.locale.value || 'en').split('-')[0].toUpperCase()

        return { locale: ['DE', 'FR', 'ES'].includes(lang) ? lang : 'EN' }
    })

    const chartStyle = computed(() => {
        loadSeries()

        return 'height: ' + (/=maximized$/.test(fhem.app.currentView) ? (window.innerHeight - 250) + 'px' : props.height)
    })

    function toLocaleDate(val) {
        return i18n.d(val, { dateStyle: mobile.value ? 'short' : 'long' })
    }

    function getDate(val, from) {
        let res,
            hours = String(val).match(/^(-?\d+(?:\.\d+)?)h$/)

        if(chart.value.picked) {
            res = new Date(from ? chart.value.from : chart.value.to)
        } else if(hours) {
            return new Date(Date.now() + Number(hours[1]) * 3600000)
        } else if(!isNaN(val)) {
            res = new Date()
            res.setDate(res.getDate() + (Number(val) || 0))
        } else {
            res = new Date(/.*T.*/.test(val) ? val : val + 'T00:00:00')
        }

        if(from) {
            res.setHours(0, 0, 0, 0)
        } else {
            res.setHours(23, 59, 59, 0)
        }

        return res
    }

    function toFhemDate(val) {
        let res = new Date(val.getTime() - (val.getTimezoneOffset() * 60 * 1000))

        return res.toISOString().slice(0, 19).replace('T', '_')
    }

    function parseLog(logData, digits) {
        let res = { data: [], isState: false },
            cols,
            ts,
            val

        for(const row of logData ? logData.split('\n') : []) {
            cols = row.split(' ')

            if(cols.length > 1 && !/^#/.test(cols[0])) {
                ts = new Date(cols[0].replace('_','T'))
                val = parseFloat(cols[1])

                if(isNaN(val)) {
                    val = stateToNumber(cols[1])
                    if(val === null) continue
                    res.isState = true
                }

                res.data.push([ts, val.toFixed(digits)])
            }
        }

        return res
    }

    function getDeviceName(key) {
        for(const device of props.devices || []) {
            if(device.split(':')[0] === key) return device.split(':').slice(1).join(':')
        }

        return key
    }

    function replaceSpecKey(spec) {
        let parts = spec.split(':')

        parts[0] = getDeviceName(parts[0])

        return parts.join(':')
    }

    function stateToNumber(state) {
        let s = String(state).trim().toLowerCase()

        if(['on', 'true', 'open', 'opened', 'yes'].includes(s)) return 1
        if(['off', 'false', 'closed', 'close', 'no'].includes(s)) return 0

        return null
    }

    async function loadData() {
        let defs = fhem.handleDefs(props.el.serie, ['data', 'name', 'digits', 'suffix', 'type'], [null, '', 0, '', 'line'], true),
            cmd,
            log,
            prev,
            data,
            from,
            to,
            end,
            xAxisType,
            res = []

        if(defs.length > 0) {
            for(const def of defs) {
                from = null
                to = null

                if(/^get.*/.test(def.data)) {
                    xAxisType = 'time'
                    cmd = def.data.split(' ')

                    cmd[1] = getDeviceName(cmd[1])
                    for(let i = 6; i < cmd.length; i++) cmd[i] = replaceSpecKey(cmd[i])

                    from = getDate(cmd[4], true)
                    to = getDate(cmd[5], false)
                    end = to > new Date() ? new Date() : to

                    if(!chart.value.picked) {
                        chart.value.from = from
                        chart.value.to = to
                    }

                    cmd[4] = toFhemDate(from)
                    cmd[5] = toFhemDate(to)

                    log = parseLog(await fhem.request('text', cmd.join(' ')), def.digits)
                    data = log.data

                    if(log.isState || data.length === 0) {
                        cmd[4] = toFhemDate(new Date(from.getTime() - lookBackHours * 3600000))
                        cmd[5] = toFhemDate(new Date(from.getTime() - 1000))

                        prev = parseLog(await fhem.request('text', cmd.join(' ')), def.digits)

                        if(prev.isState && prev.data.length > 0 && (log.isState || data.length === 0)) {
                            data.unshift([from, prev.data[prev.data.length - 1][1]])
                            log.isState = true
                        }
                    }

                    if(log.isState && data.length > 0 && end > data[data.length - 1][0]) data.push([end, data[data.length - 1][1]])

                } else if(/^\[.*\]/.test(def.data)) {
                    data = fhem.stringToJson(def.data)
                } else {
                    data = [fhem.replacer('%n(' + def.digits + ')', def.data, true)]
                }

                res.push({ xAxisType: xAxisType, type: def.type, name: def.name, digits: def.digits, suffix: def.suffix, from, to, data })
            }
        }

        return res
    }

    async function loadSeries() {
        let preset = {
            tooltip: { trigger: 'axis' },
            legend: { data: [], bottom: 10 },
            backgroundColor: 'rgba(255, 255, 255, 0)',
            grid: { top: 30, bottom: 60, left: 60, right: 60 },
            animationDuration: 300,
            series: [],
            yAxis: [],
            xAxis: {}
        },        
        options = JSON.parse(JSON.stringify(fhem.getEl(props.el, ['options']) || {})),
        options2 = JSON.parse(JSON.stringify(fhem.getEl(props.el, ['options2']) || {})),
        opts = Object.assign(preset, /=maximized$/.test(fhem.app.currentView) && Object.keys(options2).length > 0 ? options2 : options ),
        range = { from: null, to: null },
        label

        chart.value.fromMenu = false
        chart.value.toMenu = false
        chart.value.loaded = false

        data = await loadData()

        for(const serie of data) {
            if(serie.from && (!range.from || serie.from < range.from)) range.from = serie.from
            if(serie.to && (!range.to || serie.to > range.to)) range.to = serie.to
        }

        if(range.from && opts.xAxis.min === undefined) opts.xAxis.min = range.from.getTime()
        if(range.to && opts.xAxis.max === undefined) opts.xAxis.max = Math.min(range.to.getTime(), Date.now())

        for(const [ idx, serie ] of Object.entries(data)) {
            label = { 
                formatter: (val) => { 
                    return val.toLocaleString(i18n.locale.value, { minimumFractionDigits: serie.digits, maximumFractionDigits: serie.digits }) + serie.suffix
                } 
            }

            if(!opts.series[idx]) opts.series[idx] = {}
            if(!opts.yAxis[idx]) opts.yAxis[idx] = {}
            if(!opts.legend.data) opts.legend.data = []

            if(!opts.xAxis.type) opts.xAxis.type = serie.xAxisType
            if(!opts.yAxis[idx].type) opts.yAxis[idx].type = 'value'
            if(!opts.yAxis[idx].axisLabel) opts.yAxis[idx].axisLabel = {}
            if(!opts.yAxis[idx].axisLabel.formatter) opts.yAxis[idx].axisLabel.formatter = label.formatter
            if(!opts.legend.data[idx]) opts.legend.data[idx] = serie.name
            if(!opts.series[idx].name) opts.series[idx].name = serie.name
            if(!opts.series[idx].type) opts.series[idx].type = serie.type
            if(!opts.series[idx].data) opts.series[idx].data = serie.data
            if(!opts.series[idx].detail) opts.series[idx].detail = {}
            if(!opts.series[idx].detail.formatter) opts.series[idx].detail.formatter = label.formatter
            if(!opts.series[idx].tooltip) opts.series[idx].tooltip = {}
            if(!opts.series[idx].tooltip.valueFormatter) opts.series[idx].tooltip.valueFormatter = label.formatter
        }

        fhem.log(7, 'Chartdata chart.loaded.', opts)

        option.value = Object.assign({}, opts)
        chart.value.loaded = true
    }
</script>

<template>
    <div v-if="/=maximized$/.test(fhem.app.currentView)" class="mx-4 my-4 text-right">
        <v-menu
            v-model="chart.fromMenu"
            :close-on-content-click="false">
            
            <template v-slot:activator="{ props }">
                <v-btn 
                    v-bind="props" 
                    variant="outlined" 
                    append-icon="mdi-calendar"
                    class="mr-2">
                    {{ toLocaleDate(chart.from) }}
                </v-btn>
            </template>
            
            <v-locale-provider :locale="i18n.locale.value">
                <v-date-picker 
                    v-model="chart.from" 
                    color="secondary" 
                    @update:model-value="chart.picked = true; loadSeries()">
                </v-date-picker>
            </v-locale-provider>
        </v-menu>
        -
        <v-menu
            v-model="chart.toMenu"
            :close-on-content-click="false">
            
            <template v-slot:activator="{ props }">
                <v-btn 
                    v-bind="props" 
                    variant="outlined" 
                    append-icon="mdi-calendar"
                    class="ml-2">
                    {{ toLocaleDate(chart.to) }}
                </v-btn>
            </template>
            
            <v-locale-provider :locale="i18n.locale.value">
                <v-date-picker 
                    v-model="chart.to" 
                    color="secondary" 
                    @update:model-value="chart.picked = true; loadSeries()">
                </v-date-picker>
            </v-locale-provider>
        </v-menu>
    </div>

    <div :style="chartStyle">
        <v-skeleton-loader v-if="!chart.loaded" type="text, image, text" />
        <v-chart v-if="chart.loaded" :option="option" :init-options="chartLocale" :theme="theme.global.name.value === 'dark' ? 'dark' : 'light'" autoresize />
    </div>
</template>
