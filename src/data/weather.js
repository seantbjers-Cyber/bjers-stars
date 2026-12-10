// Weather for the kids' screens: the week's forecast from Open-Meteo (free, no key) and a simple
// "what to wear" chosen from how cold the morning feels, the day's high, and rain or snow.
// Temperatures are Fahrenheit. The playground shows a made-up week instead, so every outfit can be seen.
import { useEffect, useState } from 'react'
import { SANDBOX } from '../config.js'
import { addDays, parseDay } from './time.js'

export const WEATHER_DEFAULTS = { weatherOn: true, weatherPlace: 'Bristol, CT', weatherLat: 41.6718, weatherLon: -72.9493 }

const CACHE_KEY = 'treehouse-weather-v1'
const FRESH_MS = 30 * 60 * 1000
const KEEP_MS = 12 * 60 * 60 * 1000
const NOW_MS = 3 * 60 * 60 * 1000

const RAIN = new Set([51, 53, 55, 56, 57, 61, 63, 65, 66, 67, 80, 81, 82, 95, 96, 99])
const SNOW = new Set([71, 73, 75, 77, 85, 86])
const STORM = new Set([95, 96, 99])

// WMO weather codes, in words a child knows.
export function describe(code, isDay = true) {
  if (code === 0) return isDay ? { word: 'Sunny', emoji: '☀️' } : { word: 'Clear', emoji: '🌙' }
  if (code === 1) return isDay ? { word: 'Mostly sunny', emoji: '🌤️' } : { word: 'Mostly clear', emoji: '🌙' }
  if (code === 2) return { word: 'Partly cloudy', emoji: '⛅' }
  if (code === 3) return { word: 'Cloudy', emoji: '☁️' }
  if (code === 45 || code === 48) return { word: 'Foggy', emoji: '🌫️' }
  if (code === 56 || code === 57 || code === 66 || code === 67) return { word: 'Icy rain', emoji: '🌧️' }
  if (code >= 51 && code <= 55) return { word: 'Drizzly', emoji: '🌦️' }
  if (code === 61 || code === 63) return { word: 'Rainy', emoji: '🌧️' }
  if (code === 65 || code === 82) return { word: 'Pouring rain', emoji: '🌧️' }
  if (code === 80 || code === 81) return { word: 'Rain showers', emoji: '🌦️' }
  if (code === 75) return { word: 'Lots of snow', emoji: '❄️' }
  if (code === 71 || code === 73 || code === 77) return { word: 'Snowy', emoji: '🌨️' }
  if (code === 85 || code === 86) return { word: 'Snow showers', emoji: '🌨️' }
  if (STORM.has(code)) return { word: 'Thunderstorms', emoji: '⛈️' }
  return { word: 'Cloudy', emoji: '☁️' }
}

// What to wear for one day. The coat comes from the morning, when they head out; shorts or long
// pants come from the high. Rain and snow add their own gear.
export function outfitFor(day) {
  const high = Number(day.high)
  const morning = Number.isFinite(Number(day.morning)) ? Number(day.morning) : Number(day.low)
  const snowy = SNOW.has(day.code) || (day.snowIn || 0) >= 0.2
  const stormy = STORM.has(day.code)
  const wet = !snowy && (RAIN.has(day.code) || ((day.rainChance || 0) >= 50 && (day.rainIn || 0) >= 0.04))
  const items = []
  const add = (emoji, label) => { if (!items.some((x) => x.label === label)) items.push({ emoji, label }) }

  if (snowy) {
    add('🧥', 'Snow jacket'); add('👖', 'Snow pants'); add('👢', 'Snow boots'); add('🧤', 'Mittens'); add('🧣', 'Hat and scarf')
    return { items, note: 'It is going to snow, so put on your snow boots, mittens and a warm coat.' }
  }

  let note
  let coat = null
  if (morning < 25) { coat = 'Winter coat'; note = 'It is freezing this morning, so wear your winter coat, a hat and gloves.' }
  else if (morning < 40) { coat = 'Warm coat'; note = 'It is cold this morning, so wear your warm coat.' }
  else if (morning < 55) {
    coat = high >= 65 ? 'Light jacket' : 'Jacket'
    note = high >= 65 ? 'It is chilly this morning and warm later, so wear a jacket you can take off.' : 'It is cool today, so bring a jacket.'
  }
  const shorts = high >= 75 && morning >= 60

  if (coat) add('🧥', coat)
  if (!coat || high >= 70 || coat === 'Light jacket') add('👕', 'T-shirt')
  add(shorts ? '🩳' : '👖', shorts ? 'Shorts' : 'Long pants')
  if (morning < 25) { add('🧣', 'Hat and scarf'); add('🧤', 'Gloves') }
  else if (morning < 32) add('🧤', 'Gloves')

  if (!coat) {
    if (high >= 80) note = 'It is hot today, so wear shorts and a T-shirt.'
    else if (shorts) note = 'It is warm enough for shorts today.'
    else note = 'It is a nice day for a T-shirt and long pants.'
  }
  if (high >= 80 && day.code <= 1 && !wet) {
    add('🧴', 'Sunscreen')
    note = 'It is hot and sunny, so wear shorts and put on sunscreen.'
  }

  if (wet) {
    const warmCoat = coat === 'Winter coat' || coat === 'Warm coat'
    if (!warmCoat) {
      const i = items.findIndex((x) => x.emoji === '🧥')
      if (i >= 0) items[i] = { emoji: '🧥', label: 'Raincoat' }
      else items.unshift({ emoji: '🧥', label: 'Raincoat' })
    }
    add('👢', 'Rain boots')
    add('☂️', 'Umbrella')
    if (stormy) note = `There may be thunderstorms, so wear your ${warmCoat ? 'warm coat' : 'raincoat'} and come inside if you hear thunder.`
    else note = warmCoat ? 'It is cold and rainy, so wear your warm coat and rain boots.' : 'It is going to rain, so wear your raincoat and rain boots.'
  }
  return { items: items.slice(0, 5), note }
}

export function dayName(date, today, short = false) {
  if (date === today) return 'Today'
  if (!short && date === addDays(today, 1)) return 'Tomorrow'
  return parseDay(date).toLocaleDateString('en-US', { weekday: short ? 'short' : 'long' })
}

function normalize(json) {
  const d = json.daily
  const h = json.hourly || { time: [], apparent_temperature: [] }
  const at = new Map(h.time.map((t, i) => [t, i]))
  const days = d.time.map((date, i) => {
    const m = at.get(`${date}T08:00`)
    return {
      date,
      code: d.weather_code[i],
      high: d.temperature_2m_max[i],
      low: d.temperature_2m_min[i],
      morning: m != null ? h.apparent_temperature[m] : d.temperature_2m_min[i],
      rainChance: d.precipitation_probability_max ? d.precipitation_probability_max[i] || 0 : 0,
      rainIn: (d.rain_sum ? d.rain_sum[i] || 0 : 0) + (d.showers_sum ? d.showers_sum[i] || 0 : 0),
      snowIn: d.snowfall_sum ? d.snowfall_sum[i] || 0 : 0,
    }
  })
  const c = json.current || {}
  return { fetchedAt: Date.now(), now: { temp: c.temperature_2m, code: c.weather_code, isDay: c.is_day !== 0 }, days }
}

async function fetchForecast(lat, lon) {
  const q = new URLSearchParams({
    latitude: String(lat), longitude: String(lon),
    current: 'temperature_2m,weather_code,is_day',
    hourly: 'apparent_temperature',
    daily: 'weather_code,temperature_2m_max,temperature_2m_min,precipitation_probability_max,rain_sum,showers_sum,snowfall_sum',
    temperature_unit: 'fahrenheit', precipitation_unit: 'inch', timezone: 'auto', forecast_days: '7',
  })
  const res = await fetch(`https://api.open-meteo.com/v1/forecast?${q}`)
  if (!res.ok) throw new Error(`weather ${res.status}`)
  return normalize(await res.json())
}

function readCache(lat, lon, maxAge) {
  try {
    const c = JSON.parse(localStorage.getItem(CACHE_KEY) || 'null')
    if (c && c.lat === lat && c.lon === lon && c.data && Date.now() - c.data.fetchedAt < maxAge) return c.data
  } catch { /* storage may be off */ }
  return null
}

function writeCache(lat, lon, data) {
  try { localStorage.setItem(CACHE_KEY, JSON.stringify({ lat, lon, data })) } catch { /* storage may be off */ }
}

// A made-up week for the playground with one of each kind of day.
export function sampleWeek(today) {
  const plan = [
    { code: 61, high: 46, low: 38, morning: 39, rainChance: 90, rainIn: 0.6 },
    { code: 73, high: 30, low: 21, morning: 19, rainChance: 80, snowIn: 3.5 },
    { code: 0, high: 33, low: 17, morning: 16 },
    { code: 2, high: 52, low: 37, morning: 42 },
    { code: 1, high: 68, low: 45, morning: 47 },
    { code: 0, high: 84, low: 66, morning: 69 },
    { code: 95, high: 78, low: 64, morning: 66, rainChance: 80, rainIn: 0.8 },
  ]
  return {
    sample: true,
    fetchedAt: Date.now(),
    now: { temp: 41, code: 61, isDay: true },
    days: plan.map((p, i) => ({ rainChance: 0, rainIn: 0, snowIn: 0, ...p, date: addDays(today, i) })),
  }
}

// The forecast to show, or null when weather is off or not available.
export function useWeather(settings, today) {
  const on = settings.weatherOn !== false
  const lat = Number(settings.weatherLat) || WEATHER_DEFAULTS.weatherLat
  const lon = Number(settings.weatherLon) || WEATHER_DEFAULTS.weatherLon
  const [data, setData] = useState(() => (SANDBOX ? null : readCache(lat, lon, KEEP_MS)))

  useEffect(() => {
    if (!on || SANDBOX) return undefined
    let alive = true
    const load = async () => {
      const fresh = readCache(lat, lon, FRESH_MS)
      if (fresh) { if (alive) setData(fresh); return }
      try {
        const got = await fetchForecast(lat, lon)
        writeCache(lat, lon, got)
        if (alive) setData(got)
      } catch {
        const kept = readCache(lat, lon, KEEP_MS)
        if (alive) setData(kept)
      }
    }
    load()
    const t = setInterval(load, FRESH_MS)
    return () => { alive = false; clearInterval(t) }
  }, [on, lat, lon])

  if (!on) return null
  const base = SANDBOX ? sampleWeek(today) : data
  if (!base) return null
  const days = base.days.filter((d) => d.date >= today)
  if (!days.length) return null
  const nowFresh = base.sample || (Date.now() - base.fetchedAt < NOW_MS && days[0].date === today)
  return { ...base, days, now: nowFresh ? base.now : null }
}
