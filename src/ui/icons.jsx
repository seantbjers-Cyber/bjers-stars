import React from 'react'
import * as m from '@mdi/js'

// Icons are Material Design Icons (Apache 2.0), the set TaskMate and Home Assistant use.
const REG = {
  star: m.mdiStar, check: m.mdiCheck, 'check-bold': m.mdiCheckBold, close: m.mdiClose, plus: m.mdiPlus, minus: m.mdiMinus,
  bed: m.mdiBed, toothbrush: m.mdiToothbrushPaste, shirt: m.mdiTshirtCrew, backpack: m.mdiBagPersonal,
  table: m.mdiSilverwareForkKnife, basket: m.mdiBasket, toys: m.mdiToyBrick, book: m.mdiBookOpenVariant,
  'book-page': m.mdiBookOpenPageVariant, broom: m.mdiBroom, dishwasher: m.mdiDishwasher, 'watering-can': m.mdiWateringCan,
  sprout: m.mdiSprout, 'ice-cream': m.mdiIceCream, movie: m.mdiMovieOpen, cookie: m.mdiCookie, dice: m.mdiDiceMultiple,
  puzzle: m.mdiPuzzle, tree: m.mdiTree, rocket: m.mdiRocketLaunch, gift: m.mdiGift, 'gift-outline': m.mdiGiftOutline,
  trophy: m.mdiTrophy, heart: m.mdiHeart, 'hand-heart': m.mdiHandHeart, unicorn: m.mdiUnicornVariant, dog: m.mdiDog,
  cat: m.mdiCat, owl: m.mdiOwl, rabbit: m.mdiRabbit, turtle: m.mdiTurtle, penguin: m.mdiPenguin, fish: m.mdiFish,
  bee: m.mdiBee, butterfly: m.mdiButterfly, bear: m.mdiTeddyBear, castle: m.mdiCastle, car: m.mdiCar, robot: m.mdiRobot,
  sun: m.mdiWeatherSunny, 'sun-bright': m.mdiWhiteBalanceSunny, moon: m.mdiWeatherNight, clock: m.mdiClockOutline,
  calendar: m.mdiCalendarCheck, account: m.mdiAccount, family: m.mdiAccountGroup, dashboard: m.mdiViewDashboard,
  'check-circle': m.mdiCheckCircle, 'close-circle': m.mdiCloseCircle, sparkle: m.mdiStarFourPoints, shield: m.mdiShieldAccount,
  home: m.mdiHomeOutline, cog: m.mdiCogOutline, pulse: m.mdiPulse, alert: m.mdiAlertCircleOutline, bolt: m.mdiLightningBolt,
  search: m.mdiMagnify, pencil: m.mdiPencilOutline, dots: m.mdiDotsVertical, fullscreen: m.mdiFullscreen,
  'fullscreen-exit': m.mdiFullscreenExit, lock: m.mdiLock, backspace: m.mdiBackspaceOutline, back: m.mdiArrowLeft,
  'chev-left': m.mdiChevronLeft, 'chev-right': m.mdiChevronRight, 'chev-up': m.mdiChevronUp, 'chev-down': m.mdiChevronDown, collapse: m.mdiChevronDoubleLeft, menu: m.mdiMenu,
  'plus-minus': m.mdiPlusMinusVariant, fire: m.mdiFire, handshake: m.mdiHandshake, help: m.mdiHelpCircleOutline,
  bell: m.mdiBellOutline, undo: m.mdiUndo, trash: m.mdiTrashCanOutline, flag: m.mdiFlag, hand: m.mdiHandBackRight,
  smile: m.mdiEmoticonHappyOutline, party: m.mdiPartyPopper, paw: m.mdiPaw, apple: m.mdiFoodApple, shoe: m.mdiShoeSneaker,
  hanger: m.mdiHanger, popcorn: m.mdiPopcorn, palette: m.mdiPalette, music: m.mdiMusic, bike: m.mdiBike, soccer: m.mdiSoccer,
  piggy: m.mdiPiggyBank, timer: m.mdiTimerOutline, child: m.mdiAccountChildCircle, tablet: m.mdiTabletDashboard,
  phone: m.mdiCellphone, people: m.mdiAccountMultiple, list: m.mdiFormatListChecks, target: m.mdiTarget, history: m.mdiHistory,
  swap: m.mdiSwapHorizontal, inbox: m.mdiTrayFull, 'check-all': m.mdiCheckAll, sofa: m.mdiSofa, washer: m.mdiWashingMachine,
  'trash-bin': m.mdiTrashCan, flower: m.mdiFlower, water: m.mdiCupWater, food: m.mdiFoodVariant, plate: m.mdiSilverwareClean,
  leaf: m.mdiLeaf, seesaw: m.mdiSeesaw, slide: m.mdiSlide, balloon: m.mdiBalloon, cake: m.mdiCakeVariant, pizza: m.mdiPizza,
  wave: m.mdiHandWave, game: m.mdiGamepadVariant, tv: m.mdiTelevision, crown: m.mdiCrown, run: m.mdiRun, 'jump-rope': m.mdiJumpRope,
  'star-circle': m.mdiStarCircle, monitor: m.mdiMonitorDashboard,
}

export const ICON_CHOICES = {
  chores: ['bed', 'toothbrush', 'shirt', 'hanger', 'backpack', 'shoe', 'table', 'plate', 'basket', 'washer', 'toys', 'book',
    'broom', 'dishwasher', 'trash-bin', 'watering-can', 'sprout', 'paw', 'apple', 'water', 'sofa', 'leaf', 'car', 'music'],
  rewards: ['gift', 'ice-cream', 'cookie', 'cake', 'pizza', 'popcorn', 'movie', 'tv', 'game', 'dice', 'puzzle', 'book-page',
    'palette', 'music', 'bike', 'soccer', 'tree', 'slide', 'seesaw', 'balloon', 'rocket', 'castle', 'heart', 'piggy'],
  kids: ['unicorn', 'dog', 'cat', 'owl', 'rabbit', 'turtle', 'penguin', 'fish', 'bee', 'butterfly', 'bear', 'robot', 'rocket',
    'castle', 'car', 'soccer', 'music', 'palette', 'crown', 'star'],
  penalties: ['hand', 'alert', 'handshake', 'heart', 'broom', 'toys'],
}

export function iconPath(name) {
  return REG[name] || null
}

export function Icon({ name, size = 24, color = 'currentColor', className, title, style }) {
  const d = REG[name] || REG.star
  return (
    <svg className={className} width={size} height={size} viewBox="0 0 24 24" aria-hidden={title ? undefined : true}
      role={title ? 'img' : undefined} style={{ flex: 'none', display: 'block', ...style }}>
      {title ? <title>{title}</title> : null}
      <path d={d} fill={color} />
    </svg>
  )
}
