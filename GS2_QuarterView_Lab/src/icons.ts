// HUD에만 쓰는 독립 벡터 일러스트. 월드의 캐릭터와 소품은 모두 입체 메시로 그린다.
const svg = (body: string, box = '0 0 80 80') =>
  '<svg viewBox="'+box+'" xmlns="http://www.w3.org/2000/svg" aria-hidden="true" fill="none" stroke-linecap="round" stroke-linejoin="round">'+body+'</svg>'
export const portrait = svg(`
<defs>
 <linearGradient id="sky" x2="0" y2="1"><stop stop-color="#a7f2ff"/><stop offset="1" stop-color="#fff6d2"/></linearGradient>
 <linearGradient id="hair" x1=".3" y1="0" x2=".8" y2="1"><stop stop-color="#424f8c"/><stop offset=".5" stop-color="#232c56"/><stop offset="1" stop-color="#101931"/></linearGradient>
 <linearGradient id="cheek" x1=".6" y1="0" x2=".55" y2="1"><stop stop-color="#ffb485"/><stop offset=".7" stop-color="#ffddb0"/><stop offset="1" stop-color="#ffc188"/></linearGradient>
 <linearGradient id="yel"><stop stop-color="#ff9310"/><stop offset=".55" stop-color="#ffcf12"/><stop offset="1" stop-color="#fff36f"/></linearGradient>
</defs>
<circle cx="60" cy="60" r="60" fill="url(#sky)"/>
<path d="M0 122Q14 92 47 88L76 91Q96 92 114 126" fill="#173551"/>
<path d="M7 117Q8 103 23 98Q14 85 34 83Q73 75 88 99L101 123H9" fill="url(#yel)" stroke="#aa5312" stroke-width="2.2"/>
<path d="M28 111Q35 93 52 97L78 98L91 121H30" fill="#09638b"/>
<path d="M39 119Q41 91 54 93L78 94Q72 107 81 120" fill="#ff9825"/>
<path d="M45 116Q51 98 53 101L72 101L79 123L46 122" fill="#ffce09"/>
<path d="M54 101Q63 115 77 110L88 97L60 90" fill="#781e23"/>
<path d="M54 83L75 84L73 104Q63 107 57 98Z" fill="#eb8757"/>
<path d="M25 36Q22 67 42 88Q56 103 77 101Q103 97 104 71Q105 54 98 39Q85 19 64 22Q38 20 25 36" fill="url(#cheek)" stroke="#a9503e" stroke-width="1.6"/>
<path d="M27 49Q54 65 62 50L58 58Q78 51 85 37Q88 50 102 55L99 36L38 31Z" fill="#d97949" opacity=".38"/>
<path d="M33 74C18 62 18 88 36 87" fill="#ffc58c" stroke="#bc5e47" stroke-width="2"/>
<path d="M27 76Q31 74 32 81" stroke="#eb8565" stroke-width="2.6"/>
<path d="M48 53Q55 46 66 51M83 48Q93 42 98 48" stroke="#412339" stroke-width="3.2"/>
<path d="M48 70Q48 56 57 56Q68 55 67 70Q64 78 54 77Q49 76 48 70M85 66Q85 53 92 53Q100 53 99 68Q97 74 91 73Q86 72 85 66" fill="#fffef7"/>
<ellipse cx="60" cy="66.5" rx="6.6" ry="10.3" fill="#19172e"/>
<ellipse cx="93.5" cy="63.5" rx="5.1" ry="9.6" fill="#19172e"/>
<path d="M48 64Q52 52 63 57Q67 59 67 64M85 60Q88 50 95 54Q98 55 99 60" stroke="#1f1834" stroke-width="3.1"/>
<path d="M57 72Q59 76 63 72M91.5 69Q94 73 96 68" stroke="#9c5939" stroke-width="3.5"/>
<g fill="white"><circle cx="62" cy="62" r="2.6"/><circle cx="95" cy="59" r="2.3"/><circle cx="57" cy="68" r="1.25"/><circle cx="92" cy="66" r="1.1"/></g>
<path d="M74 73L77 74" stroke="#e19065" stroke-width="2"/>
<path d="M68 82Q76 83 86 79C85 93 74 97 68 82" fill="#771e36" stroke="#923135" stroke-width="1.1"/>
<path d="M72 88Q80 84 83 87Q78 94 72 88" fill="#ff7d73"/>
<path d="M69 82Q76 84 85 80" stroke="#fff9ef" stroke-width="2.4"/>
<g fill="#f99073" opacity=".62"><ellipse cx="48" cy="81" rx="8" ry="3.3"/><ellipse cx="97" cy="77" rx="5" ry="2.8"/></g>
<path d="M45 79L43 82M50 79L48 82M96 76L95 78" stroke="#ec755d" stroke-width="1.2"/>
<path d="M5 68L12 56L4 57Q5 33 22 23L15 19L39 13L38 3L58 9L74 2L72 9Q106 9 114 37L108 35L112 55L104 48L101 62Q99 46 87 35Q86 42 83 46L81 33Q71 52 57 54L64 42Q53 55 41 59L42 70L35 64L33 74Q24 65 20 74L15 68L18 79Q8 74 5 68" fill="url(#hair)" stroke="#151930" stroke-width="2.1"/>
<path d="M13 57L17 36L36 23L24 42L36 37L23 58L28 70ZM44 56L56 33L73 21L58 43L63 40ZM83 18L95 25L104 43L88 33Z" fill="#141f3e"/>
<path d="M26 28L41 13L58 15L44 19L33 30L34 24ZM45 34L54 20L71 13L60 23L59 20ZM71 17L79 9L95 16L84 16L89 20Z" fill="#6676ac"/>
<path d="M24 38L40 29L33 37M65 26L80 17L73 27L74 22L62 35M100 26L104 30" fill="#8696c6" opacity=".62"/>
<path d="M16 101Q26 91 42 100L56 108" stroke="#fff465" stroke-width="5"/>
<path d="M21 121Q24 101 33 100L44 105L39 123" fill="#1b4774" stroke="#182b43" stroke-width="2"/>
<path d="M28 112L36 104" stroke="#459ba3" stroke-width="4"/>
`,'0 0 120 120')

const shine='<path d="M12 22Q16 22 17 16Q18 22 23 22Q18 23 17 29Q16 23 12 22M62 17Q67 17 68 10Q69 17 74 17Q69 18 68 24Q67 18 62 17" fill="#fff5a3"/>'
export const icons: Record<string,string> = {
  attack: svg(`
    <path d="M11 66L4 48L17 60L34 49L24 64L42 69L21 70L15 77L15 70L4 74Z" fill="#ff7c00"/>
    <path d="M9 60L17 65L24 61L21 66L29 68L17 69L10 72L13 67Z" fill="#ffffa7"/>
    <g transform="rotate(43 40 40)">
     <path d="M31 16V5Q31 -2 40 -2Q49 -2 49 5V16Z" fill="#fa6346" stroke="#ffb28a" stroke-width="1.5"/>
     <path d="M31 16H49V60L40 78L31 60Z" fill="#ffe1a1"/>
     <path d="M31 16H49V60L44 58L39 60L35 58L31 60Z" fill="#ffb007"/>
     <path d="M43 16H49V60L43 58Z" fill="#e86e0a"/>
     <path d="M31 16H35V58L31 60Z" fill="#fff267"/>
     <path d="M43 58L49 60L40 78L42 67Z" fill="#e3974f"/>
     <path d="M36 70L40 78L44 70Z" fill="#202847"/>
     <path d="M30 9H50V17H30Z" fill="#326194"/><path d="M32 10H38V16H32Z" fill="#e0f6ff"/>
     <path d="M31 17H49M33 2L33 6" stroke="#fff9df" stroke-width="1.5"/>
    </g>`),
  dodge: svg(`
    <path d="M12 23L41 20L33 26H8M6 38L31 35L27 41H2M3 56L22 53L16 59H2M19 47L39 46L37 51H15" fill="#25bfff"/>
    <path d="M13 24H36M2 39H25M4 56H19" stroke="#a3f7ff" stroke-width="2"/>
    <circle cx="59" cy="16" r="8.2" fill="#fff"/>
    <path d="M25 32L37 23L51 28L58 38L70 30M44 33L34 47L24 59L11 66M36 47L51 52L54 67" stroke="#99ddff" stroke-width="10"/>
    <path d="M25 31L37 22L51 27L58 37L70 29M46 29L34 45L23 58L11 65M36 45L52 50L55 65" stroke="white" stroke-width="8"/>
    <path d="M35 40L43 27L54 33L42 47Z" fill="white"/>`),

  whirl:svg(`
    <path d="M71 11C36 -7 -8 16 7 33Q16 43 52 39C10 38 4 53 39 57Q56 59 38 66Q26 71 43 76C36 67 59 68 53 58C79 42 48 44 29 43C57 43 85 31 70 20Q51 7 29 20C69 17 63 34 29 31Q2 28 19 17Q36 4 71 11Z" fill="#00b5c7"/>
    <path d="M70 12C47 -2 2 8 6 26Q9 44 51 37Q72 34 73 24C69 33 34 38 18 29C-3 16 43 2 70 12ZM67 22Q60 13 37 18C9 25 48 32 56 24Q35 27 39 23Q53 18 67 22Z" fill="#60ffeb"/>
    <path d="M65 39Q30 42 21 37Q8 53 54 52Q28 50 27 46Q53 48 65 39ZM58 53Q43 59 29 55Q27 62 47 61Q29 69 43 74Q37 69 46 66Q59 62 58 53Z" fill="#21ead9"/>
    <path d="M9 24Q15 35 44 34Q67 33 71 25M24 44Q22 49 40 50M31 57L43 59" stroke="#efffff" stroke-width="2.5"/>`),
  star:svg(`
    <path d="M38 11Q40 7 42 11L51 30L71 33Q75 34 72 38L57 52L60 71Q60 74 56 72L40 62L21 72Q18 74 19 70L22 51L7 37Q5 34 9 33L29 30Z" fill="#de7812" stroke="#ffeb6c" stroke-width="1.8"/>
    <path d="M40 9L50 29L72 32L55 47L59 68L40 58L20 68L24 47L8 32L30 29Z" fill="#ffdf09"/>
    <path d="M40 9L40 42L30 29L8 32L27 35L33 33Z" fill="#fff78f"/>
    <path d="M40 42L72 32L55 47L59 68L40 58Z" fill="#ffbf00"/><path d="M20 68L40 42L40 58" fill="#ffcb20"/>
    <path d="M15 34L29 32L33 29L39 16M55 34L63 34" stroke="#ffffed" stroke-width="2.7"/>
    ${shine}`),
  rod: svg(`
    <path d="M10 68Q26 22 65 10" stroke="#10213d" stroke-width="8"/>
    <path d="M12 66Q32 18 66 10" stroke="#ffa01f" stroke-width="4"/>
    <path d="M24 42Q40 15 65 10" stroke="#fff89c" stroke-width="1.8"/>
    <path d="M10 69L20 49" stroke="#df7406" stroke-width="9"/><path d="M9 66L17 50" stroke="#ffca56" stroke-width="3"/>
    <path d="M16 45L24 49M28 31L32 34M44 16L47 21" stroke="#7699c4" stroke-width="3"/>
    <path d="M65 10L61 39M60 56V63" stroke="#e0f9ff" stroke-width="1.75"/>
    <path d="M61 34V40" stroke="#ff4b40" stroke-width="2.8"/><ellipse cx="61" cy="48" rx="8" ry="9" fill="#fff"/>
    <path d="M53 47Q56 35 66 41L69 47M53 50H69Q61 65 53 50" fill="#ff3d33"/>
    <path d="M14 31L22 25L26 16L25 25L33 29L23 28L18 36L19 29Z" fill="#9aeaff"/>`),
  berry:svg(`
    <path d="M40 36Q49 25 40 10Q42 29 18 26Q13 5 42 16Q64 0 70 6Q64 28 45 22" fill="#83f264" stroke="#147d58" stroke-width="2"/>
    <g stroke="#b92b39" stroke-width="3" fill="#ff443a"><circle cx="29" cy="45" r="15"/><circle cx="52" cy="40" r="14"/><circle cx="43" cy="58" r="15"/></g>
    <path d="M20 42L24 38M44 38L48 34M35 56L39 52" stroke="#fff3bd" stroke-width="5"/>`),
  flower:svg('<path d="M42 41L29 72Q50 70 57 56L36 62L37 39" fill="#6cda7a"/>'+Array.from({length:6},(_,i)=>'<ellipse cx="39" cy="18" rx="10" ry="17" fill="#fffff4" transform="rotate('+i*60+' 39 36)"/>').join('')+'<circle cx="39" cy="36" r="13" fill="#ffb810"/>'),
  catch:svg('<path d="M36 55Q26 23 34 11Q43 4 50 12L46 54Z" fill="#ffed71"/><circle cx="41" cy="65" r="7" fill="white"/>'+shine)
}
const paths:Record<string,string> = {
  pause:'M8 5V19M16 5V19',play:'M7 4L19 12L7 20Z',
  reset:'M4 5V11H10M4 11A8 8 0 1 1 7 18',
  more:'M4 6H9M13 6H20M4 18H13M17 18H20M9 3V9M16 15V21M4 12H6M10 12H20M7 10V14',
  close:'M6 6L18 18M6 18L18 6',plus:'M12 5V19M5 12H19',minus:'M5 12H19',
  help:'M8 8A4 4 0 1 1 14 11.4Q12 12.4 12 15M12 19V19.2',
  screen:'M9 4H4V9M15 4H20V9M4 15V20H9M20 15V20H15',
  volume:'M4 9H7L12 5V19L7 15H4ZM16 9Q19 12 16 15M19 6Q24 12 19 18',
  mute:'M4 9H7L12 5V19L7 15H4ZM16 10L21 15M16 15L21 10'
}
export function symbol(name:string) {
  return svg('<path d="'+paths[name]+'" stroke="currentColor" stroke-width="'+(name==='pause'?4:2.4)+'"/>','0 0 24 24')
}
