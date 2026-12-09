import { MOTION_PACE, MOTION_SWING } from './motion'

const clouds = [
  { x: 40, y: 56, scale: 0.92, duration: 92, delay: 0 },
  { x: 340, y: 78, scale: 0.72, duration: 108, delay: -38 },
  { x: 700, y: 48, scale: 0.84, duration: 116, delay: -71 },
]

const mistPuffs = [
  { x: 112, y: 345, rx: 24, ry: 9, duration: 4.7, delay: -1.2 },
  { x: 143, y: 353, rx: 31, ry: 12, duration: 5.4, delay: -3.4 },
  { x: 174, y: 344, rx: 26, ry: 10, duration: 4.9, delay: -2.3 },
  { x: 205, y: 351, rx: 32, ry: 12, duration: 5.8, delay: -0.8 },
  { x: 236, y: 343, rx: 23, ry: 9, duration: 4.5, delay: -3.1 },
]

const ripples = [
  { d: 'M48 369 Q76 364 104 369', delay: -1.4 },
  { d: 'M93 381 Q124 376 153 380', delay: -3.2 },
  { d: 'M191 368 Q221 363 250 367', delay: -2.1 },
  { d: 'M248 381 Q276 376 304 380', delay: -4.4 },
]

const fastStreaks = 'M137 160v45M148 181v52M159 144v43M171 164v64M184 177v52M196 151v48M208 182v58M220 159v52M230 137v48'
const slowStreaks = 'M139 169v50M154 193v54M168 155v58M183 177v62M198 147v52M212 187v58M227 163v56'
const seconds = (duration: number) => `${duration / MOTION_PACE}s`
const delay = (secondsFromStart: number) => `${secondsFromStart / MOTION_PACE}s`

function Cloud({ x, y, scale, duration, delay: start }: {
  x: number
  y: number
  scale: number
  duration: number
  delay: number
}) {
  return (
    <g transform={`translate(${x} ${y}) scale(${scale})`}>
      <animateTransform
        additive="sum"
        attributeName="transform"
        begin={delay(start)}
        dur={seconds(duration)}
        from="0 0"
        repeatCount="indefinite"
        to="1220 0"
        type="translate"
      />
      <path d="M2 30c0-10 8-18 19-18 3-11 17-16 28-9 8-11 27-8 31 5 11-4 24 3 24 15 11 3 14 18 4 24H16C7 47 2 40 2 30Z" fill="#fff" />
      <path d="M8 34c12 5 22 5 31 0 13 6 27 5 37 0 9 5 19 4 29 1 4 6 1 11-5 12H16c-7 0-10-5-8-13Z" fill="#c8e8f5" opacity=".78" />
    </g>
  )
}

function Butterfly({ x, y, color, path, duration, delay: start }: {
  x: number
  y: number
  color: string
  path: string
  duration: number
  delay: number
}) {
  return (
    <g transform={`translate(${x} ${y})`}>
      <animateMotion
        begin={delay(start)}
        dur={seconds(duration)}
        path={path}
        repeatCount="indefinite"
      />
      <g transform="scale(.45)" opacity=".85">
        <g>
          <animateTransform
            attributeName="transform"
            begin={`${delay(start)};indefinite`}
            dur={seconds(0.4)}
            repeatCount="indefinite"
            type="scale"
            values={`1 1;${1 - 0.5 * MOTION_SWING} 1;1 1`}
          />
          <path d="M0 0c-3-11-17-14-18-5-1 6 8 9 18 9C3-7 16-13 18-6 20 0 11 5 0 4Z" fill={color} />
          <path d="M0-1v9" fill="none" stroke="#554639" strokeWidth="1.5" strokeLinecap="round" />
        </g>
      </g>
    </g>
  )
}

export function SceneLife() {
  return (
    <g className="scene-life" aria-hidden="true">
      <defs>
        <clipPath id="valley-waterfall-clip">
          <path d="M137 185c-2 25-9 49-12 75-3 23 2 43 0 67-1 10-7 19-14 27h128c-9-12-14-25-15-40-3-29 1-69 1-99 0-13-2-24-4-30Z" />
        </clipPath>
        <clipPath id="valley-pond-clip">
          <path d="M5 359c63-8 122-5 184-5 61 0 108 2 137 11 21 6 17 14-5 22-54 17-194 16-272 1-43-9-69-19-44-25Z" />
        </clipPath>
        <filter id="valley-mist-soft" x="-20%" y="-40%" width="140%" height="180%">
          <feGaussianBlur stdDeviation="2" />
        </filter>
      </defs>

      <g className="scene-clouds">
        {clouds.map((cloud, index) => (
          <Cloud key={index} {...cloud} />
        ))}
      </g>

      <g className="waterfall-streaks" clipPath="url(#valley-waterfall-clip)" fill="none" strokeLinecap="round">
        <g stroke="#e8f9ff" strokeWidth="2.8" opacity=".62">
          <animateTransform attributeName="transform" dur={seconds(1.9)} from="0 0" repeatCount="indefinite" to="0 84" type="translate" />
          {[-84, 0, 84, 168].map((offset) => (
            <path key={offset} d={fastStreaks} transform={`translate(0 ${offset})`} />
          ))}
        </g>
        <g stroke="#c7edf8" strokeWidth="4" opacity=".34">
          <animateTransform attributeName="transform" dur={seconds(3.1)} from="0 0" repeatCount="indefinite" to="0 106" type="translate" />
          {[-106, 0, 106, 212].map((offset) => (
            <path key={offset} d={slowStreaks} transform={`translate(0 ${offset})`} />
          ))}
        </g>
      </g>

      <g className="water-mist" filter="url(#valley-mist-soft)">
        {mistPuffs.map((puff, index) => (
          <ellipse
            key={index}
            cx={puff.x}
            cy={puff.y}
            rx={puff.rx}
            ry={puff.ry}
            fill="#f6fdff"
            opacity=".31"
          >
            <animate attributeName="opacity" begin={delay(puff.delay)} dur={seconds(puff.duration)} repeatCount="indefinite" values=".18;.46;.18" />
            <animateTransform
              attributeName="transform"
              begin={delay(puff.delay)}
              dur={seconds(puff.duration)}
              from={`0 ${2 * MOTION_SWING}`}
              repeatCount="indefinite"
              to={`0 ${-4 * MOTION_SWING}`}
              type="translate"
            />
          </ellipse>
        ))}
      </g>

      <g clipPath="url(#valley-pond-clip)" fill="none" stroke="#e5fbff" strokeLinecap="round">
        {ripples.map((ripple, index) => (
          <path key={index} d={ripple.d} opacity=".45" strokeWidth={index % 2 ? 1.2 : 1.7}>
            <animate attributeName="opacity" begin={delay(ripple.delay)} dur={seconds(5.8)} repeatCount="indefinite" values=".18;.62;.18" />
            <animateTransform
              attributeName="transform"
              begin={delay(ripple.delay)}
              dur={seconds(7.2)}
              from={`${-10 * MOTION_SWING} 0`}
              repeatCount="indefinite"
              to={`${12 * MOTION_SWING} 0`}
              type="translate"
            />
          </path>
        ))}
        <ellipse cx="179" cy="360" rx="22" ry="3" opacity=".35" stroke="#ecfcff" strokeWidth="1.4">
          <animate
            attributeName="rx"
            begin={delay(1.4)}
            dur={seconds(4.2)}
            repeatCount="indefinite"
            values={`${10};${10 + 44 * MOTION_SWING};10`}
          />
          <animate
            attributeName="ry"
            begin={delay(1.4)}
            dur={seconds(4.2)}
            repeatCount="indefinite"
            values={`${2};${2 + 6 * MOTION_SWING};2`}
          />
          <animate attributeName="opacity" begin={delay(1.4)} dur={seconds(4.2)} repeatCount="indefinite" values=".48;0;.48" />
        </ellipse>
      </g>

      <g className="pond-butterflies">
        <Butterfly
          x={252}
          y={376}
          color="#f3e3a0"
          path="M0 0c8-7 17 7 27 0 8-6 16 7 6 11-9 4-21 0-33-11Z"
          duration={22}
          delay={-3}
        />
        <Butterfly
          x={300}
          y={383}
          color="#bfe3ef"
          path="M0 0c-8 7-16-7-27 0-8 6-16-7-6-11 9-4 21-1 33 11Z"
          duration={26}
          delay={-5}
        />
      </g>

    </g>
  )
}

const oceanBubbles = [
  { x: 62, y: 407, r: 4, duration: 10, delay: -2 },
  { x: 105, y: 376, r: 6, duration: 13, delay: -8 },
  { x: 260, y: 397, r: 5, duration: 11, delay: -5 },
  { x: 435, y: 412, r: 4, duration: 12, delay: -10 },
  { x: 620, y: 389, r: 6, duration: 14, delay: -4 },
  { x: 805, y: 407, r: 4, duration: 11, delay: -7 },
  { x: 922, y: 381, r: 5, duration: 13, delay: -1 },
  { x: 966, y: 412, r: 3, duration: 9, delay: -6 },
]

const oceanRays = [
  { d: 'M75 31 108 35 200 181 161 174Z', duration: 19, delay: -3 },
  { d: 'M287 28 322 31 371 162 337 158Z', duration: 23, delay: -11 },
  { d: 'M565 29 600 30 656 179 615 172Z', duration: 21, delay: -7 },
  { d: 'M842 29 875 27 923 155 889 153Z', duration: 25, delay: -16 },
]

export function OceanLife() {
  return (
    <g className="ocean-life" aria-hidden="true" pointerEvents="none">
      {oceanRays.map((ray, index) => (
        <path d={ray.d} fill="#e8fcff" key={index} opacity=".12">
          <animate attributeName="opacity" begin={`${ray.delay}s`} dur={`${ray.duration}s`} repeatCount="indefinite" values=".06;.2;.08;.16;.06" />
          <animateTransform attributeName="transform" begin={`${ray.delay}s`} dur={`${ray.duration * 1.4}s`} from="-4 0" repeatCount="indefinite" to="8 0" type="translate" />
        </path>
      ))}
      {oceanBubbles.map((bubble, index) => (
        <g key={index} transform={`translate(${bubble.x} ${bubble.y})`}>
          <animateTransform additive="sum" attributeName="transform" begin={`${bubble.delay}s`} dur={`${bubble.duration}s`} from="0 0" repeatCount="indefinite" to={`${(index % 2 ? 7 : -7)} -330`} type="translate" />
          <circle r={bubble.r} fill="#d6f8ff" opacity=".28">
            <animate attributeName="opacity" begin={`${bubble.delay}s`} dur={`${bubble.duration}s`} repeatCount="indefinite" values=".1;.55;.3;.1" />
          </circle>
          <circle cx={-bubble.r * .28} cy={-bubble.r * .3} r={bubble.r * .22} fill="#fff" opacity=".72" />
        </g>
      ))}
    </g>
  )
}

export function ForegroundFerns() {
  return (
    <g className="foreground-ferns" aria-hidden="true">
      <g transform="translate(52 560)">
        <g>
          <animateTransform
            attributeName="transform"
            dur={seconds(5.1)}
            repeatCount="indefinite"
            type="rotate"
            values={`${-2 * MOTION_SWING} 0 0;${2 * MOTION_SWING} 0 0;${-2 * MOTION_SWING} 0 0`}
          />
          <image href={`${import.meta.env.BASE_URL}sprites/fern.webp`} x="-66" y="-132" width="132" height="132" preserveAspectRatio="none" />
        </g>
      </g>
      <g transform="translate(992 560) scale(-1 1)">
        <g>
          <animateTransform
            attributeName="transform"
            begin={delay(-2.5)}
            dur={seconds(5.6)}
            repeatCount="indefinite"
            type="rotate"
            values={`${2 * MOTION_SWING} 0 0;${-2 * MOTION_SWING} 0 0;${2 * MOTION_SWING} 0 0`}
          />
          <image href={`${import.meta.env.BASE_URL}sprites/fern.webp`} x="-57" y="-114" width="114" height="114" preserveAspectRatio="none" />
        </g>
      </g>
    </g>
  )
}
