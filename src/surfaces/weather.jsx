import React, { useState } from 'react'
import { useStore } from '../data/store.jsx'
import { dayName, describe, outfitFor, useWeather } from '../data/weather.js'
import { Icon } from '../ui/icons.jsx'

function Emo({ e, label, size }) {
  return <span className="wx-e" role="img" aria-label={label} style={{ fontSize: size }}>{e}</span>
}

// Today's weather in one line; tap it to step through the week and see what to wear each day.
export function WeatherCard({ child = null }) {
  const { settings, today } = useStore()
  const wx = useWeather(settings, today)
  const [open, setOpen] = useState(false)
  const [pick, setPick] = useState(0)
  if (!wx) return null
  const big = !!(child && child.preReader)
  const days = wx.days
  const first = days[0]
  const i = Math.min(pick, days.length - 1)
  const day = days[i]
  const look = describe(wx.now ? wx.now.code : first.code, wx.now ? wx.now.isDay : true)
  const todayFit = outfitFor(first)
  const desc = describe(day.code)
  const fit = outfitFor(day)
  const toggle = () => { setOpen(!open); setPick(0) }

  return (
    <div className={`card wx ${open ? 'open' : ''}`}>
      <button type="button" className="wx-sum" aria-expanded={open} onClick={toggle}>
        <Emo e={look.emoji} label={look.word} size={big ? 48 : 42} />
        <span className="wx-now">
          <b>{Math.round(wx.now ? wx.now.temp : first.high)}°</b>
          <span>{look.word}, high {Math.round(first.high)}°</span>
        </span>
        <span className="wx-peek" role="img" aria-label={`Wear: ${todayFit.items.map((x) => x.label).join(', ')}`}>
          {todayFit.items.slice(0, 4).map((x) => <span key={x.label} aria-hidden="true">{x.emoji}</span>)}
        </span>
        <Icon name={open ? 'chev-up' : 'chev-down'} size={28} />
      </button>
      {open ? (
        <div className="wx-more">
          <div className="wx-week" role="tablist" aria-label="Days">
            {days.map((d, j) => (
              <button key={d.date} type="button" role="tab" aria-selected={j === i} className={`wx-chip ${j === i ? 'on' : ''}`} onClick={() => setPick(j)}>
                <span>{dayName(d.date, today, true)}</span>
                <span className="wx-chip-e" aria-hidden="true">{describe(d.code).emoji}</span>
                <b>{Math.round(d.high)}°</b>
              </button>
            ))}
          </div>
          <div className="wx-nav">
            <button type="button" className="icon-btn" disabled={i === 0} onClick={() => setPick(i - 1)} aria-label="Day before"><Icon name="chev-left" size={32} /></button>
            <b>{dayName(day.date, today)}</b>
            <button type="button" className="icon-btn" disabled={i >= days.length - 1} onClick={() => setPick(i + 1)} aria-label="Next day"><Icon name="chev-right" size={32} /></button>
          </div>
          <div className="wx-big">
            <Emo e={desc.emoji} label={desc.word} size={big ? 76 : 64} />
            <div>
              <b>{desc.word}</b>
              <span>High {Math.round(day.high)}°, low {Math.round(day.low)}°</span>
              {i === 0 && wx.now ? <span>Right now {Math.round(wx.now.temp)}°</span> : null}
            </div>
          </div>
          <div className="wx-h">What to wear</div>
          <div className={`wx-items ${big ? 'big' : ''}`}>
            {fit.items.map((x) => (
              <div className="wx-item" key={x.label}>
                <Emo e={x.emoji} label={x.label} size={big ? 52 : 40} />
                <span>{x.label}</span>
              </div>
            ))}
          </div>
          <p className="wx-note">{fit.note}</p>
          {wx.sample ? <p className="wx-sample">This is a made-up week so you can see every kind of day. The real app shows the forecast for {settings.weatherPlace || 'Bristol, CT'}.</p> : null}
        </div>
      ) : null}
    </div>
  )
}
