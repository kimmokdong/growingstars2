// 인게임 HUD의 버튼·색·레이아웃을 건드리지 않도록 편집기 범위에만 적용한다.
export const css=`
.gsav {
  --edge:clamp(14px,2.65vh,28px);--panel:clamp(440px,42.3vw,610px);--pad:clamp(18px,1.85vw,30px);
  --title:Jua,"Nunito Variable","Malgun Gothic",sans-serif;
  --green:#16745b;--ink:#183e38;--mist:#e2f3ed;--cream:#fffdf5;--accent:#ffdb6a;--stroke:#dbe6dc;
  position:fixed;inset:0;z-index:380;display:grid;grid-template-columns:minmax(0,1fr) var(--panel);
  isolation:isolate;overflow:hidden;background:#cfe8d9;color:var(--ink);
  font:700 15px/1.32 "Nunito Variable","Malgun Gothic","Apple SD Gothic Neo",sans-serif;
  word-break:keep-all;letter-spacing:-.027em;text-align:left;user-select:none;
  -webkit-tap-highlight-color:transparent;overscroll-behavior:contain;
  padding:var(--edge) max(var(--edge),env(safe-area-inset-right)) var(--edge) 0;
}
.gsav *, .gsav *::before,.gsav *::after {box-sizing:border-box}
.gsav img,.gsav svg {display:block;flex:none;pointer-events:none}
.gsav h2,.gsav h3 {font-family:var(--title);font-weight:400;margin:0}
.gsav button {
  -webkit-appearance:none;appearance:none;display:inline-flex;align-items:center;justify-content:center;
  margin:0;padding:0;gap:6px;position:relative;min-width:0;color:inherit;background:none;
  border:0;font:inherit;line-height:1.24;letter-spacing:inherit;cursor:pointer;touch-action:manipulation;
  transition:background-color .14s ease,color .14s ease,box-shadow .14s ease,transform .14s ease;
}
.gsav button:disabled {opacity:.4;cursor:default}
.gsav button[hidden] {display:none!important}
.gsav button:active:not(:disabled){transform:translateY(1px)}
.gsav button:focus-visible {outline:3px solid #e79813;outline-offset:2px;z-index:2}
.gsav [aria-pressed=true]:focus-visible {outline-color:#d8810d}
.gsav-status {position:absolute;left:-9999px;width:1px;height:1px;overflow:hidden}
.gsav-scene,.gsav-scene canvas {position:absolute;inset:0;width:100%;height:100%;pointer-events:none}
.gsav-scene:after {content:"";position:absolute;inset:0;background:linear-gradient(119deg,#fffbd141,transparent 28%,transparent 68%,#24664920),linear-gradient(0deg,#66402725,transparent 22%)}
.gsav-view {position:relative;display:flex;align-items:center;flex-direction:column;min-width:0;min-height:0}
.gsav-title {
  align-self:flex-start;display:flex;align-items:center;gap:10px;background:#fffdf5f2;
  border-radius:17px;padding:9px 19px 9px 11px;box-shadow:0 3px 16px #27442c19,0 1px 3px #27442c13;
  font-size:clamp(21px,2.02vw,30px);margin-left:calc(var(--edge) * 1.26)!important
}
.gsav-title img {width:35px;height:35px}
.gsav-area {flex:1;width:100%;cursor:grab;touch-action:none}
.gsav-area.gsav-grabbing {cursor:grabbing}
.gsav-preview {display:flex;flex-direction:column;align-items:center;gap:14px;padding:2px 8px 5px}
.gsav-rotation,.gsav-trials {
  display:flex;align-items:stretch;gap:4px;border:1px solid #fffefaed;box-shadow:0 3px 14px #412b1633,0 1px 4px #412b1612;
  background:#fffdf5f5;padding:5px;border-radius:22px;max-width:100%
}
.gsav-rotation {padding:3px 5px;border-radius:26px;background:#fffefaed}
.gsav-rotation button {height:37px;gap:7px;padding:0 12px;font-size:14px;border-radius:22px}
.gsav-rotation button svg {width:24px;height:24px;color:var(--green)}
.gsav-rotation kbd {font:800 13px "Nunito Variable",sans-serif;min-width:22px;padding:2px;background:#fff;border:1px solid #c4dbce;border-bottom-width:2px;border-radius:6px;color:#466256}
.gsav-trials button {height:46px;padding:0 17px;border-radius:17px;font-size:16px}
.gsav-trials button[aria-pressed=true] {background:var(--green);color:white}
.gsav-trials button svg {width:24px;height:24px}
.gsav-panel {
  display:flex;flex-direction:column;min-width:0;min-height:0;max-height:100%;
  background:var(--cream);border-radius:28px;position:relative;overflow:hidden;
  box-shadow:0 10px 45px #27513c30,0 3px 14px #1a443521;
  border:2px solid #fff;padding:var(--pad);padding-block:clamp(15px,2.86vh,29px);
}
.gsav-panel header,.gsav-tools,.gsav-steps,.gsav-tabs,.gsav-panel footer {display:flex;align-items:center;flex:none}
.gsav-panel header {justify-content:space-between;padding-bottom:clamp(11px,2.11vh,22px)}
.gsav-steps {gap:4px;padding:4px;border-radius:18px;background:#eff2e7}
.gsav-steps button {
  font:400 19px/1 var(--title);height:39px;padding:0 14px 0 10px;border-radius:14px;color:#597369;
}
.gsav-steps button[aria-pressed=true] {color:white;background:var(--green);box-shadow:0 2px 3px #0e5a3c29}
.gsav-steps b {display:grid;place-items:center;font:900 14px "Nunito Variable",sans-serif;width:23px;height:23px;border-radius:50%;background:#e0e6d8;letter-spacing:0}
.gsav-steps [aria-pressed=true] b {background:var(--accent);color:#22483c}
.gsav-tools {gap:5px;color:#476458}
.gsav-tools button {height:39px;font-size:14px;gap:4px;padding-inline:9px;border-radius:13px}
.gsav-tools button svg {width:19px;height:19px;stroke-width:2.25}
.gsav-tabs {gap:4px;border-bottom:1px solid var(--stroke);padding-bottom:clamp(9px,1.77vh,17px)}
.gsav-tabs button {flex:1;flex-direction:column;font-size:14px;gap:4px;height:65px;border-radius:15px;color:#536f62}
.gsav-tabs button svg {width:25px;height:25px;stroke-width:1.75}
.gsav-tabs button[aria-pressed=true] {background:#daf0e6;color:#106249;box-shadow:inset 0 0 0 1.5px #a4d2c1}
.gsav-tabs button[aria-pressed=true] svg {stroke-width:2.05}
.gsav-scroll {display:flex;flex-direction:column;flex:1;min-height:0;overflow:auto;scrollbar-width:thin;scrollbar-color:#adcdbb transparent;margin:0 -6px;padding:clamp(11px,2.08vh,22px) 6px 7px;gap:clamp(10px,1.73vh,18px);overscroll-behavior:contain}
.gsav-options {display:flex;flex-direction:column;justify-content:center;gap:12px;flex:1;min-height:145px}
.gsav[data-part=type] .gsav-options {min-height:calc(166px + clamp(71px,11.5vh,122px))}
.gsav:is([data-part=top],[data-part=bag],[data-part=hair]) .gsav-options {min-height:224px}
.gsav-grid,.gsav-suggestions {display:grid;grid-template-columns:repeat(var(--cols),minmax(0,1fr));gap:10px}
.gsav-grid {grid-auto-rows:minmax(0,1fr);flex:1;min-height:119px}
.gsav[data-part=face] .gsav-grid,
.gsav[data-part=eyes] .gsav-grid,.gsav[data-part=brows] .gsav-grid,
.gsav[data-part=mouth] .gsav-grid,.gsav[data-part=bottom] .gsav-grid,
.gsav[data-part=shoes] .gsav-grid,.gsav[data-part=weapon] .gsav-grid {max-height:clamp(194px,29vh,258px)}
.gsav:is([data-part=eyes],[data-part=brows],[data-part=mouth]) .gsav-grid {max-height:315px}
.gsav[data-part=nose] .gsav-grid {max-height:186px}
.gsav:is([data-part=eyes],[data-part=brows],[data-part=mouth],[data-part=nose]) .gsav-grid img {flex:none;width:auto;aspect-ratio:1;height:calc(100% - 34px);max-width:100%;border-radius:13px}
.gsav[data-part=type] .gsav-grid {min-height:121px;max-height:227px}
.gsav[data-part=hair] .gsav-grid,.gsav[data-part=top] .gsav-grid {min-height:223px}
.gsav[data-part=bag] .gsav-grid {min-height:222px}
.gsav[data-part=hair] .gsav-label {font-size:clamp(12px,1vw,15px);padding-inline:0;white-space:nowrap}
.gsav-pick {
  flex-direction:column;gap:0!important;overflow:hidden;min-height:0;border-radius:18px;
  background:linear-gradient(155deg,#f5f3e8 3%,#eee9db 92%)!important;
  padding:7px 6px 0!important;color:#36564c!important;box-shadow:inset 0 0 0 1.5px #dedfd1;
}
.gsav-pick[aria-pressed=true] {
  background:linear-gradient(155deg,#e6f6eb,#bcebd8)!important;
  box-shadow:inset 0 0 0 3px #178067;color:#0d6c4e!important;
}
.gsav-pick:after {
  content:"";position:absolute;inset:0;border-radius:inherit;pointer-events:none;
  box-shadow:inset 0 0 0 1.5px #dedfd1
}
.gsav-pick[aria-pressed=true]:after {box-shadow:inset 0 0 0 3px #178067}
.gsav-pick img {min-height:0;flex:1;width:100%;height:0;object-fit:contain;object-position:center 55%}
.gsav-pick img:not([src]) {opacity:0}
.gsav-label {width:100%;flex:none;display:block;font-size:15px;text-align:center;line-height:1;padding:9px 0 13px}
.gsav-check {
  position:absolute;right:7px;top:7px;width:24px;height:24px;background:var(--green);
  color:white;display:none;place-items:center;border-radius:50%;box-shadow:0 0 0 2px #eefaf1
}
.gsav-check svg {width:16px;height:16px;stroke-width:3}
.gsav-pick[aria-pressed=true] .gsav-check {display:grid}
.gsav-presets {flex:none}
.gsav-presets h3 {display:flex;align-items:center;gap:6px;font-size:18px;margin:0 0 7px}
.gsav-presets h3 svg {width:19px;height:19px;fill:#ffdd71;stroke:#d89224}
.gsav-presets h3 small {font:650 13px "Nunito Variable","Malgun Gothic",sans-serif;color:#667b70;margin-left:2px}
.gsav-suggestions {--cols:4;gap:8px}
.gsav-suggestions .gsav-pick {height:clamp(71px,11.5vh,122px);border-radius:15px;padding-bottom:4px!important}
.gsav-suggestions .gsav-check {width:20px;height:20px;right:5px;top:5px}
.gsav-suggestions .gsav-pick:nth-child(2):not([aria-pressed=true]) {background:#f8e6e1!important}
.gsav-suggestions .gsav-pick:nth-child(3):not([aria-pressed=true]) {background:#dfedf5!important}
.gsav-suggestions .gsav-pick:nth-child(4):not([aria-pressed=true]) {background:#ece6f6!important}
.gsav-colors {flex:none;border-top:1px solid var(--stroke);padding-top:clamp(6px,1.25vh,15px)}
.gsav-swatches {display:grid;grid-template-columns:79px repeat(8,minmax(0,1fr));align-items:center}
.gsav-swatches strong {font-size:14px;font-weight:760}
.gsav-swatches button {width:100%;height:clamp(39px,5.99vh,53px);border-radius:16px}
.gsav-swatches button span {display:grid;place-items:center;border-radius:50%;background:var(--swatch);width:clamp(27px,2.37vw,37px);aspect-ratio:1;box-shadow:inset 0 0 0 1px #17392a22}
.gsav-swatches button svg {visibility:hidden;color:white;filter:drop-shadow(0 1px 2px #17282965);width:65%;stroke-width:3}
.gsav-swatches button[aria-pressed=true] span {box-shadow:0 0 0 2px var(--cream),0 0 0 4px var(--green),inset 0 0 0 1px #17392a22}
.gsav-swatches button[aria-pressed=true] svg {visibility:visible}
.gsav-topColor [data-id="5"] svg,.gsav-topColor [data-id="0"] svg {color:#324137;filter:none}
.gsav-panel footer {margin-top:clamp(7px,1.35vh,19px);gap:12px}
.gsav-panel footer button {height:clamp(48px,7.45vh,65px);border-radius:17px;font:400 21px/1 var(--title);gap:9px}
.gsav-cancel {flex:.85;background:#eff1e8!important;box-shadow:inset 0 0 0 1.5px #d6dfd3;color:#405e51!important}
.gsav-next {flex:2;background:var(--accent)!important;box-shadow:inset 0 -4px 0 #f4bd46,0 3px 9px #cda22d29;color:#183f35!important}
.gsav-next svg {stroke-width:2.7}
@media(hover:hover) {
 .gsav button:not([aria-pressed=true],:disabled):hover {background:#e4efe5}
 .gsav-pick:not([aria-pressed=true]):hover:after {box-shadow:inset 0 0 0 2px #74b49e}
 .gsav:not([data-part=hair]) .gsav-pick:hover img {transform:scale(1.035)}
 .gsav-pick img {transition:transform .18s ease-out}
 .gsav-next:hover {background:#ffe58c!important}
}
@media(max-width:1100px) {
 .gsav {--pad:17px;--edge:14px}
 .gsav-steps button {font-size:18px;padding-right:12px}
 .gsav-tools button {padding-inline:6px;font-size:13px}
 .gsav-tabs button {font-size:13px}
 .gsav-label {font-size:14px}
 .gsav-trials button {padding:0 11px;font-size:15px}
 .gsav-swatches {grid-template-columns:67px repeat(8,minmax(0,1fr))}
}
@media(max-height:709px) {
 .gsav {--edge:10px}
 .gsav-panel {padding-block:13px}
 .gsav-panel header {padding-bottom:8px}
 .gsav-tabs {padding-bottom:7px}
 .gsav-tabs button {height:53px;font-size:13px}
 .gsav-tabs button svg {width:22px;height:22px}
 .gsav-preview {gap:8px;padding-bottom:1px}
 .gsav-trials button {height:38px}
 .gsav-scroll {gap:8px;padding-top:9px}
 .gsav-options {gap:7px}
 .gsav[data-part=type] .gsav-options {min-height:224px}
 .gsav-label {padding:6px 0 10px}
 .gsav-colors {padding-top:4px}
 .gsav-swatches button {height:36px}
 .gsav-swatches button span {max-width:26px}
 .gsav-panel footer {margin-top:2px}
 .gsav-suggestions .gsav-pick {height:68px}
}
@media(max-width:945px) and (orientation:landscape) {
 .gsav {--panel:46.5vw;--pad:13px}
 .gsav[data-part=hair] .gsav-pick {padding-inline:2px!important}
 .gsav[data-part=hair] .gsav-label {font-size:11.5px;letter-spacing:-.057em;white-space:normal}
 .gsav-trials button {padding:0 10px;font-size:14px;gap:3px}
 .gsav-trials button svg {width:20px;height:20px}
 .gsav-tools {gap:1px}
 .gsav-tools button {font-size:12px;padding-inline:4px}
 .gsav-tools button svg {width:16px;height:16px}
 .gsav-steps button {font-size:16px;height:35px;padding-inline:7px}
 .gsav-tabs {gap:2px}
 .gsav-tabs button {font-size:12px}
 .gsav-swatches {grid-template-columns:58px repeat(8,minmax(0,1fr))}
 .gsav-swatches button span {max-width:24px}
 .gsav-swatches strong {font-size:13px}
}
@media(orientation:portrait),(max-width:680px) {
 .gsav {display:flex;flex-direction:column;--edge:10px;--pad:16px;padding:0 var(--edge) max(7px,env(safe-area-inset-bottom))}
 .gsav-view {height:42%;flex:none;padding-top:2px}
 .gsav-title {position:absolute;top:14px;left:0;font-size:18px;padding:7px 11px;gap:6px;margin:0!important}
 .gsav-title img {width:26px;height:26px}
 .gsav-panel {flex:1;border-radius:23px;padding-block:12px}
 .gsav-preview {gap:5px;width:100%;padding-bottom:9px}
 .gsav-rotation {position:absolute;right:5px;bottom:70px;flex-direction:column;align-items:stretch;gap:2px;border-radius:17px;padding:3px}
 .gsav-rotation button {height:38px;font-size:13px;padding:0 7px}
 .gsav-rotation kbd {display:none}
 .gsav-trials button {height:39px;font-size:14px}
 .gsav-area {margin-top:9px}
 .gsav-panel header {padding-bottom:7px}
 .gsav-tabs {padding-bottom:7px}
 .gsav-tabs button {height:51px;font-size:13px}
 .gsav-tabs button svg {width:22px;height:22px}
 .gsav-options {gap:8px}
 .gsav[data-part=type] .gsav-options {min-height:230px}
 .gsav:is([data-part=top],[data-part=bag],[data-part=hair]) .gsav-options {min-height:180px}
 .gsav[data-part=type] .gsav-grid {min-height:115px}
 .gsav:is([data-part=top],[data-part=bag],[data-part=hair]) .gsav-grid {min-height:180px}
 .gsav-scroll {gap:10px;padding-top:9px}
 .gsav-label {font-size:13px;padding:6px 0 9px}
 .gsav-panel footer {margin-top:4px}
 .gsav-panel footer button {height:46px;font-size:19px}
 .gsav-suggestions .gsav-pick {height:74px}
 .gsav-colors {padding-top:4px}
 .gsav-swatches button {height:40px}
}
@media(max-width:600px) {
 .gsav {--edge:6px;--pad:10px}
 .gsav-title {font-size:0;padding:5px;gap:0}
 .gsav-title img {width:27px;height:27px}
 .gsav-steps {gap:1px}
 .gsav-steps button {font-size:16px;height:32px;padding:0 7px;gap:4px}
 .gsav-steps b {width:19px;height:19px;font-size:12px}
 .gsav-tools {gap:1px}
 .gsav-tools button {padding-inline:3px;font-size:12px;gap:3px}
 .gsav-tools button svg {width:15px;height:15px}
 .gsav-trials {gap:1px}
 .gsav-trials button {font-size:13px;padding:0 7px;gap:3px}
 .gsav-trials button svg {width:19px;height:19px}
 .gsav-rotation {right:0}
 .gsav-rotation button {font-size:12px;padding:0 6px}
 .gsav-grid,.gsav-suggestions {gap:6px}
 .gsav[data-part=hair] .gsav-pick {padding-inline:2px!important}
 .gsav[data-part=hair] .gsav-label {font-size:clamp(11px,2.98vw,12px);letter-spacing:-.057em;white-space:normal}
 .gsav-tabs {gap:2px}
 .gsav-tabs button {font-size:12px}
 .gsav-label {font-size:12px}
 .gsav-swatches {grid-template-columns:58px repeat(8,minmax(0,1fr))}
 .gsav-swatches strong {font-size:12px}
 .gsav-swatches button span {max-width:min(6.1vw,26px)}
 .gsav-panel footer {gap:7px}
}
@media(orientation:portrait) and (max-height:819px) {
 .gsav-view {height:clamp(215px,calc(100% - 473px),42%)}
}

.gsav .gsav-random{flex:none;min-height:43px;width:100%;border-radius:14px;background:#ffdf86;color:#443821;gap:8px;font:19px var(--title)}
.gsav-random svg{width:21px}
.gsav[data-step=face] .gsav-tabs button {position:relative;padding-inline:0;min-width:0;white-space:nowrap}
.gsav-tabs .gsav-fixed:after{content:"";position:absolute;top:6px;right:4px;background:#1b926c;width:6px;height:6px;border-radius:50%}
.gsav .gsav-eyeColor{grid-template-columns:74px repeat(6,minmax(0,1fr))}
.gsav:is([data-part=face],[data-part=eyes],[data-part=brows],[data-part=mouth]) .gsav-options{min-height:249px}
@media(max-width:580px){.gsav[data-step=face] .gsav-tabs button{font-size:11px}}
.gsav[data-part=hair] .gsav-label{padding:2px 0 5px}
.gsav[data-part=hair] .gsav-pick{padding-top:4px!important;border-radius:14px}
@media (max-width:580px){.gsav[data-part=hair] .gsav-label{font-size:11px}}
.gsav .gsav-dye,.gsav .gsav-dye label{display:flex;align-items:center;gap:10px}
.gsav .gsav-dye{margin-top:5px;padding:5px 10px;border-radius:13px;background:#edf4e9;font-size:14px;font-weight:750;justify-content:space-between}
.gsav-dye label{flex:1;cursor:pointer}
.gsav-dye input{padding:0;border:0;cursor:pointer;width:44%;height:28px;background:transparent}
.gsav-dye output{font-variant-numeric:tabular-nums}
.gsav[data-part=hair] .gsav-options{min-height:350px}
.gsav[data-part=hair] .gsav-grid{gap:6px}
.gsav[data-part=hair] .gsav-check{width:18px;height:18px;right:5px;top:5px}
.gsav[data-part=hair] .gsav-check svg{width:13px;height:13px}
@media(orientation:landscape) and (max-height:820px){
 .gsav[data-part=hair] .gsav-panel{padding-block:12px}
 .gsav[data-part=hair] .gsav-panel header{padding-bottom:7px}
 .gsav[data-part=hair] .gsav-tabs{padding-bottom:6px}
 .gsav[data-part=hair] .gsav-tabs button{height:50px}
 .gsav[data-part=hair] .gsav-scroll{padding-block:8px 3px;gap:6px}
 .gsav[data-part=hair] .gsav-colors{padding-top:4px}
}
@media(orientation:portrait) and (min-width:681px){
 .gsav[data-part=hair] .gsav-options{min-height:266px}
}
@media(max-width:680px){
 .gsav[data-part=hair] .gsav-options{min-height:390px}
}
.gsav[data-part=top] .gsav-grid{min-height:222px;gap:6px}
.gsav[data-part=top] .gsav-options{min-height:222px}
.gsav[data-part=top] .gsav-label{font-size:clamp(11px,1vw,14px);padding:3px 0 7px;letter-spacing:-.045em}
.gsav[data-part=top] .gsav-pick{padding-inline:1px!important}
.gsav .gsav-colors .gsav-random{font-size:16px;margin-bottom:6px}
.gsav:is([data-part=bottom],[data-part=shoes]) .gsav-label{font-size:13px;padding-inline:0}
`
