"use client";

// Motion graphic da home: visão geral do RoboStage (loop de 16 s, fundo transparente).
// Animação feita só com CSS dentro do SVG; não precisa de biblioteca.
// São 86 animações (algumas de `fill`, que repintam o SVG a cada quadro):
// antes rodavam para sempre, mesmo fora da tela e com a aba escondida.
// Agora param fora da tela (inclusive no modo leve) e com "reduzir movimento".

import { useEffect, useRef } from "react";
import { prefersReducedMotion, useInView } from "@/components/stage";
const SVG = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 680 500" width="100%" height="auto" role="img" aria-label="Visão geral animada do RoboStage">
<style>
@keyframes rs-a1{0.000%{transform:rotate(0deg)}100.000%{transform:rotate(360deg)}}
@keyframes rs-a2{0.000%{transform:translateY(0)}25.000%{transform:translateY(-5px)}50.000%{transform:translateY(0)}75.000%{transform:translateY(-5px)}100.000%{transform:translateY(0)}}
@keyframes rs-a3{0.000%{fill:#1E46A0}23.125%{fill:#1E46A0}26.250%{fill:#CF2A2A}48.125%{fill:#CF2A2A}51.250%{fill:#1F1D1B}73.125%{fill:#1F1D1B}76.250%{fill:#1E46A0}100.000%{fill:#1E46A0}}
@keyframes rs-a4{0.000%{opacity:1}5.000%{opacity:.25}10.000%{opacity:1}15.000%{opacity:.25}20.000%{opacity:1}25.000%{opacity:.25}30.000%{opacity:1}35.000%{opacity:.25}40.000%{opacity:1}45.000%{opacity:.25}50.000%{opacity:1}55.000%{opacity:.25}60.000%{opacity:1}65.000%{opacity:.25}70.000%{opacity:1}75.000%{opacity:.25}80.000%{opacity:1}85.000%{opacity:.25}90.000%{opacity:1}95.000%{opacity:.25}100.000%{opacity:1}}
@keyframes rs-a5{0.000%{opacity:0;transform:translateY(18px)}2.500%{opacity:1;transform:translateY(0)}22.500%{opacity:1;transform:translateY(0)}24.688%{opacity:0;transform:translateY(-14px)}100.000%{opacity:0;transform:translateY(-14px)}}
@keyframes rs-a6{0.000%{stroke-dashoffset:289.0}1.875%{stroke-dashoffset:289.0}20.625%{stroke-dashoffset:0}100.000%{stroke-dashoffset:0}}
@keyframes rs-a7{0.000%{transform:rotate(0deg)}1.875%{transform:rotate(0deg)}20.625%{transform:rotate(360deg)}100.000%{transform:rotate(360deg)}}
@keyframes rs-a8{0.000%{opacity:0;transform:scale(0)}6.250%{opacity:0;transform:scale(0)}8.219%{opacity:1;transform:scale(1.18)}9.062%{opacity:1;transform:scale(1)}100.000%{opacity:1;transform:scale(1)}}
@keyframes rs-a9{0.000%{opacity:0;transform:scale(0)}9.688%{opacity:0;transform:scale(0)}11.656%{opacity:1;transform:scale(1.18)}12.500%{opacity:1;transform:scale(1)}100.000%{opacity:1;transform:scale(1)}}
@keyframes rs-a10{0.000%{opacity:0;transform:scale(0)}13.125%{opacity:0;transform:scale(0)}15.094%{opacity:1;transform:scale(1.18)}15.938%{opacity:1;transform:scale(1)}100.000%{opacity:1;transform:scale(1)}}
@keyframes rs-a11{0.000%{transform:scaleY(0)}3.125%{transform:scaleY(0)}6.562%{transform:scaleY(1)}100.000%{transform:scaleY(1)}}
@keyframes rs-a12{0.000%{transform:scaleY(0)}4.000%{transform:scaleY(0)}7.438%{transform:scaleY(1)}100.000%{transform:scaleY(1)}}
@keyframes rs-a13{0.000%{transform:scaleY(0)}4.875%{transform:scaleY(0)}8.312%{transform:scaleY(1)}100.000%{transform:scaleY(1)}}
@keyframes rs-a14{0.000%{transform:scaleY(0)}5.750%{transform:scaleY(0)}9.188%{transform:scaleY(1)}100.000%{transform:scaleY(1)}}
@keyframes rs-a15{0.000%{transform:scaleY(0)}6.625%{transform:scaleY(0)}10.062%{transform:scaleY(1)}100.000%{transform:scaleY(1)}}
@keyframes rs-a16{0.000%{transform:scaleY(0)}7.500%{transform:scaleY(0)}10.938%{transform:scaleY(1)}100.000%{transform:scaleY(1)}}
@keyframes rs-a17{0.000%{transform:scaleY(0)}8.375%{transform:scaleY(0)}11.812%{transform:scaleY(1)}100.000%{transform:scaleY(1)}}
@keyframes rs-a18{0.000%{stroke-dashoffset:200}12.500%{stroke-dashoffset:200}16.250%{stroke-dashoffset:0}100.000%{stroke-dashoffset:0}}
@keyframes rs-a19{0.000%{opacity:0;transform:scale(0)}16.875%{opacity:0;transform:scale(0)}18.844%{opacity:1;transform:scale(1.18)}19.688%{opacity:1;transform:scale(1)}100.000%{opacity:1;transform:scale(1)}}
@keyframes rs-a20{0.000%{opacity:0;transform:translateY(18px)}25.000%{opacity:0;transform:translateY(18px)}27.500%{opacity:1;transform:translateY(0)}47.500%{opacity:1;transform:translateY(0)}49.688%{opacity:0;transform:translateY(-14px)}100.000%{opacity:0;transform:translateY(-14px)}}
@keyframes rs-a21{0.000%{stroke-dashoffset:352}28.125%{stroke-dashoffset:352}32.188%{stroke-dashoffset:242}35.625%{stroke-dashoffset:152}38.750%{stroke-dashoffset:70}41.875%{stroke-dashoffset:0}100.000%{stroke-dashoffset:0}}
@keyframes rs-a22{0.000%{opacity:0;transform:scale(0)}31.875%{opacity:0;transform:scale(0)}33.406%{opacity:1;transform:scale(1.18)}34.062%{opacity:1;transform:scale(1)}100.000%{opacity:1;transform:scale(1)}}
@keyframes rs-a23{0.000%{opacity:0;transform:scale(0)}35.312%{opacity:0;transform:scale(0)}36.844%{opacity:1;transform:scale(1.18)}37.500%{opacity:1;transform:scale(1)}100.000%{opacity:1;transform:scale(1)}}
@keyframes rs-a24{0.000%{opacity:0;transform:scale(0)}38.438%{opacity:0;transform:scale(0)}39.969%{opacity:1;transform:scale(1.18)}40.625%{opacity:1;transform:scale(1)}100.000%{opacity:1;transform:scale(1)}}
@keyframes rs-a25{0.000%{opacity:0;transform:scale(0)}41.562%{opacity:0;transform:scale(0)}43.094%{opacity:1;transform:scale(1.18)}43.750%{opacity:1;transform:scale(1)}100.000%{opacity:1;transform:scale(1)}}
@keyframes rs-a26{0.000%{transform:translate(185px,360px) rotate(0deg)}28.125%{transform:translate(185px,360px) rotate(0deg)}32.188%{transform:translate(185px,250px) rotate(0deg)}32.938%{transform:translate(185px,250px) rotate(90deg)}35.625%{transform:translate(275px,250px) rotate(90deg)}36.375%{transform:translate(275px,250px) rotate(0deg)}38.750%{transform:translate(275px,168px) rotate(0deg)}39.500%{transform:translate(275px,168px) rotate(90deg)}41.875%{transform:translate(345px,168px) rotate(90deg)}100.000%{transform:translate(345px,168px) rotate(90deg)}}
@keyframes rs-a27{0.000%{stroke-dashoffset:160}31.250%{stroke-dashoffset:160}37.500%{stroke-dashoffset:0}100.000%{stroke-dashoffset:0}}
@keyframes rs-a28{0.000%{stroke-dashoffset:170}35.000%{stroke-dashoffset:170}41.875%{stroke-dashoffset:0}100.000%{stroke-dashoffset:0}}
@keyframes rs-a29{0.000%{opacity:0;transform:scale(0)}41.562%{opacity:0;transform:scale(0)}43.094%{opacity:1;transform:scale(1.18)}43.750%{opacity:1;transform:scale(1)}100.000%{opacity:1;transform:scale(1)}}
@keyframes rs-a30{0.000%{transform:scaleX(0)}38.750%{transform:scaleX(0)}42.500%{transform:scaleX(1)}100.000%{transform:scaleX(1)}}
@keyframes rs-a31{0.000%{transform:scaleX(0)}40.312%{transform:scaleX(0)}44.062%{transform:scaleX(1)}100.000%{transform:scaleX(1)}}
@keyframes rs-a32{0.000%{transform:scaleX(0)}41.875%{transform:scaleX(0)}45.625%{transform:scaleX(1)}100.000%{transform:scaleX(1)}}
@keyframes rs-a33{0.000%{opacity:0;transform:scale(0)}43.750%{opacity:0;transform:scale(0)}45.719%{opacity:1;transform:scale(1.18)}46.562%{opacity:1;transform:scale(1)}100.000%{opacity:1;transform:scale(1)}}
@keyframes rs-a34{0.000%{opacity:0;transform:translateY(18px)}50.000%{opacity:0;transform:translateY(18px)}52.500%{opacity:1;transform:translateY(0)}72.500%{opacity:1;transform:translateY(0)}74.688%{opacity:0;transform:translateY(-14px)}100.000%{opacity:0;transform:translateY(-14px)}}
@keyframes rs-a35{0.000%{transform:translateY(0)}60.938%{transform:translateY(0)}63.438%{transform:translateY(-52px)}100.000%{transform:translateY(-52px)}}
@keyframes rs-a36{0.000%{opacity:0;transform:translateY(0) scale(.6)}52.500%{opacity:0;transform:translateY(0) scale(.6)}55.000%{opacity:1;transform:translateY(0) scale(1)}60.938%{opacity:1;transform:translateY(0) scale(1)}63.438%{opacity:1;transform:translateY(-52px) scale(1)}100.000%{opacity:1;transform:translateY(-52px) scale(1)}}
@keyframes rs-a37{0.000%{transform:translateY(0)}65.938%{transform:translateY(0)}68.438%{transform:translateY(-52px)}100.000%{transform:translateY(-52px)}}
@keyframes rs-a38{0.000%{opacity:0;transform:scale(0)}51.875%{opacity:0;transform:scale(0)}53.844%{opacity:1;transform:scale(1.18)}54.688%{opacity:1;transform:scale(1)}100.000%{opacity:1;transform:scale(1)}}
@keyframes rs-a39{0.000%{transform:translate(0,0) rotate(0deg)}55.937%{transform:translate(0,0) rotate(0deg)}57.187%{transform:translate(4px,-8px) rotate(-4deg)}60.312%{transform:translate(130px,96px) rotate(3deg)}60.938%{transform:translate(130px,104px) rotate(0deg)}65.938%{transform:translate(130px,104px) rotate(0deg)}68.438%{transform:translate(130px,52px) rotate(0deg)}100.000%{transform:translate(130px,52px) rotate(0deg)}}
@keyframes rs-a40{0.000%{opacity:0}54.375%{opacity:0}55.937%{opacity:1}61.562%{opacity:1}63.125%{opacity:0}100.000%{opacity:0}}
@keyframes rs-a41{0.000%{transform:translate(0,0) rotate(0deg)}61.562%{transform:translate(0,0) rotate(0deg)}62.812%{transform:translate(4px,-8px) rotate(-4deg)}65.312%{transform:translate(130px,44px) rotate(3deg)}65.938%{transform:translate(130px,52px) rotate(0deg)}100.000%{transform:translate(130px,52px) rotate(0deg)}}
@keyframes rs-a42{0.000%{opacity:0}60.000%{opacity:0}61.562%{opacity:1}66.562%{opacity:1}68.125%{opacity:0}100.000%{opacity:0}}
@keyframes rs-a43{0.000%{opacity:0;transform:scale(0)}67.188%{opacity:0;transform:scale(0)}69.156%{opacity:1;transform:scale(1.18)}70.000%{opacity:1;transform:scale(1)}100.000%{opacity:1;transform:scale(1)}}
@keyframes rs-a44{0.000%{opacity:0;transform:translateY(18px)}75.000%{opacity:0;transform:translateY(18px)}77.500%{opacity:1;transform:translateY(0)}97.500%{opacity:1;transform:translateY(0)}99.688%{opacity:0;transform:translateY(-14px)}100.000%{opacity:0;transform:translateY(-14px)}}
@keyframes rs-a45{0.000%{stroke-dashoffset:74}78.125%{stroke-dashoffset:74}81.250%{stroke-dashoffset:0}100.000%{stroke-dashoffset:0}}
@keyframes rs-a46{0.000%{stroke-dashoffset:56}78.125%{stroke-dashoffset:56}81.250%{stroke-dashoffset:0}100.000%{stroke-dashoffset:0}}
@keyframes rs-a47{0.000%{stroke-dashoffset:74}78.750%{stroke-dashoffset:74}81.875%{stroke-dashoffset:0}100.000%{stroke-dashoffset:0}}
@keyframes rs-a48{0.000%{stroke-dashoffset:56}78.750%{stroke-dashoffset:56}81.875%{stroke-dashoffset:0}100.000%{stroke-dashoffset:0}}
@keyframes rs-a49{0.000%{stroke-dashoffset:106}81.875%{stroke-dashoffset:106}85.000%{stroke-dashoffset:0}100.000%{stroke-dashoffset:0}}
@keyframes rs-a50{0.000%{stroke-dashoffset:86}81.875%{stroke-dashoffset:86}85.000%{stroke-dashoffset:0}100.000%{stroke-dashoffset:0}}
@keyframes rs-a51{0.000%{stroke-dashoffset:22}85.000%{stroke-dashoffset:22}88.125%{stroke-dashoffset:0}100.000%{stroke-dashoffset:0}}
@keyframes rs-a52{0.000%{opacity:0;transform:scale(0)}76.250%{opacity:0;transform:scale(0)}78.219%{opacity:1;transform:scale(1.18)}79.062%{opacity:1;transform:scale(1)}100.000%{opacity:1;transform:scale(1)}}
@keyframes rs-a53{0.000%{opacity:0;transform:scale(0)}76.750%{opacity:0;transform:scale(0)}78.719%{opacity:1;transform:scale(1.18)}79.562%{opacity:1;transform:scale(1)}100.000%{opacity:1;transform:scale(1)}}
@keyframes rs-a54{0.000%{opacity:0;transform:scale(0)}77.250%{opacity:0;transform:scale(0)}79.219%{opacity:1;transform:scale(1.18)}80.062%{opacity:1;transform:scale(1)}100.000%{opacity:1;transform:scale(1)}}
@keyframes rs-a55{0.000%{opacity:0;transform:scale(0)}77.750%{opacity:0;transform:scale(0)}79.719%{opacity:1;transform:scale(1.18)}80.562%{opacity:1;transform:scale(1)}100.000%{opacity:1;transform:scale(1)}}
@keyframes rs-a56{0.000%{opacity:0;transform:scale(0)}81.250%{opacity:0;transform:scale(0)}82.781%{opacity:1;transform:scale(1.18)}83.438%{opacity:1;transform:scale(1)}100.000%{opacity:1;transform:scale(1)}}
@keyframes rs-a57{0.000%{opacity:0;transform:scale(0)}81.562%{opacity:0;transform:scale(0)}83.094%{opacity:1;transform:scale(1.18)}83.750%{opacity:1;transform:scale(1)}100.000%{opacity:1;transform:scale(1)}}
@keyframes rs-a58{0.000%{opacity:0;transform:scale(0)}84.688%{opacity:0;transform:scale(0)}86.219%{opacity:1;transform:scale(1.18)}86.875%{opacity:1;transform:scale(1)}100.000%{opacity:1;transform:scale(1)}}
@keyframes rs-a59{0.000%{transform:scaleY(0)}85.000%{transform:scaleY(0)}88.750%{transform:scaleY(1)}100.000%{transform:scaleY(1)}}
@keyframes rs-a60{0.000%{transform:scaleY(0)}85.938%{transform:scaleY(0)}89.688%{transform:scaleY(1)}100.000%{transform:scaleY(1)}}
@keyframes rs-a61{0.000%{transform:scaleY(0)}86.875%{transform:scaleY(0)}90.625%{transform:scaleY(1)}100.000%{transform:scaleY(1)}}
@keyframes rs-a62{0.000%{opacity:0;transform:translateY(-90px)}88.750%{opacity:0;transform:translateY(-90px)}90.938%{opacity:1;transform:translateY(4px)}91.875%{opacity:1;transform:translateY(-6px)}92.812%{opacity:1;transform:translateY(0)}100.000%{opacity:1;transform:translateY(0)}}
@keyframes rs-a63{0.000%{opacity:0;transform:scale(.6)}92.188%{opacity:0;transform:scale(.6)}93.438%{opacity:1;transform:scale(1)}95.938%{opacity:0;transform:scale(1.25)}100.000%{opacity:0;transform:scale(1.25)}}
@keyframes rs-a64{0.000%{opacity:0;transform:translate(0,0) rotate(0deg)}92.346%{opacity:0;transform:translate(0,0) rotate(0deg)}92.971%{opacity:1;transform:translate(0,8px) rotate(30deg)}98.596%{opacity:0;transform:translate(-16px,202px) rotate(-476deg)}100.000%{opacity:0;transform:translate(-16px,202px) rotate(-476deg)}}
@keyframes rs-a65{0.000%{opacity:0;transform:translate(0,0) rotate(0deg)}94.718%{opacity:0;transform:translate(0,0) rotate(0deg)}95.343%{opacity:1;transform:translate(0,8px) rotate(30deg)}99.688%{opacity:0;transform:translate(-17px,167px) rotate(-336deg)}100.000%{opacity:0;transform:translate(-17px,167px) rotate(-336deg)}}
@keyframes rs-a66{0.000%{opacity:0;transform:translate(0,0) rotate(0deg)}93.202%{opacity:0;transform:translate(0,0) rotate(0deg)}93.827%{opacity:1;transform:translate(0,8px) rotate(30deg)}99.452%{opacity:0;transform:translate(5px,216px) rotate(-521deg)}100.000%{opacity:0;transform:translate(5px,216px) rotate(-521deg)}}
@keyframes rs-a67{0.000%{opacity:0;transform:translate(0,0) rotate(0deg)}92.068%{opacity:0;transform:translate(0,0) rotate(0deg)}92.693%{opacity:1;transform:translate(0,8px) rotate(30deg)}98.318%{opacity:0;transform:translate(-18px,197px) rotate(-531deg)}100.000%{opacity:0;transform:translate(-18px,197px) rotate(-531deg)}}
@keyframes rs-a68{0.000%{opacity:0;transform:translate(0,0) rotate(0deg)}92.780%{opacity:0;transform:translate(0,0) rotate(0deg)}93.405%{opacity:1;transform:translate(0,8px) rotate(30deg)}99.030%{opacity:0;transform:translate(2px,162px) rotate(-386deg)}100.000%{opacity:0;transform:translate(2px,162px) rotate(-386deg)}}
@keyframes rs-a69{0.000%{opacity:0;transform:translate(0,0) rotate(0deg)}92.197%{opacity:0;transform:translate(0,0) rotate(0deg)}92.822%{opacity:1;transform:translate(0,8px) rotate(30deg)}98.447%{opacity:0;transform:translate(2px,196px) rotate(-314deg)}100.000%{opacity:0;transform:translate(2px,196px) rotate(-314deg)}}
@keyframes rs-a70{0.000%{opacity:0;transform:translate(0,0) rotate(0deg)}92.061%{opacity:0;transform:translate(0,0) rotate(0deg)}92.686%{opacity:1;transform:translate(0,8px) rotate(30deg)}98.311%{opacity:0;transform:translate(-1px,166px) rotate(460deg)}100.000%{opacity:0;transform:translate(-1px,166px) rotate(460deg)}}
@keyframes rs-a71{0.000%{opacity:0;transform:translate(0,0) rotate(0deg)}93.005%{opacity:0;transform:translate(0,0) rotate(0deg)}93.630%{opacity:1;transform:translate(0,8px) rotate(30deg)}99.255%{opacity:0;transform:translate(-10px,170px) rotate(-432deg)}100.000%{opacity:0;transform:translate(-10px,170px) rotate(-432deg)}}
@keyframes rs-a72{0.000%{opacity:0;transform:translate(0,0) rotate(0deg)}93.516%{opacity:0;transform:translate(0,0) rotate(0deg)}94.141%{opacity:1;transform:translate(0,8px) rotate(30deg)}99.688%{opacity:0;transform:translate(19px,220px) rotate(284deg)}100.000%{opacity:0;transform:translate(19px,220px) rotate(284deg)}}
@keyframes rs-a73{0.000%{opacity:0;transform:translate(0,0) rotate(0deg)}93.182%{opacity:0;transform:translate(0,0) rotate(0deg)}93.807%{opacity:1;transform:translate(0,8px) rotate(30deg)}99.432%{opacity:0;transform:translate(-3px,211px) rotate(-516deg)}100.000%{opacity:0;transform:translate(-3px,211px) rotate(-516deg)}}
@keyframes rs-a74{0.000%{opacity:0;transform:translate(0,0) rotate(0deg)}92.118%{opacity:0;transform:translate(0,0) rotate(0deg)}92.743%{opacity:1;transform:translate(0,8px) rotate(30deg)}98.368%{opacity:0;transform:translate(-6px,195px) rotate(302deg)}100.000%{opacity:0;transform:translate(-6px,195px) rotate(302deg)}}
@keyframes rs-a75{0.000%{opacity:0;transform:translate(0,0) rotate(0deg)}94.365%{opacity:0;transform:translate(0,0) rotate(0deg)}94.990%{opacity:1;transform:translate(0,8px) rotate(30deg)}99.688%{opacity:0;transform:translate(-1px,156px) rotate(-520deg)}100.000%{opacity:0;transform:translate(-1px,156px) rotate(-520deg)}}
@keyframes rs-a76{0.000%{opacity:0;transform:translate(0,0) rotate(0deg)}92.065%{opacity:0;transform:translate(0,0) rotate(0deg)}92.690%{opacity:1;transform:translate(0,8px) rotate(30deg)}98.315%{opacity:0;transform:translate(-5px,206px) rotate(282deg)}100.000%{opacity:0;transform:translate(-5px,206px) rotate(282deg)}}
@keyframes rs-a77{0.000%{opacity:0;transform:translate(0,0) rotate(0deg)}91.946%{opacity:0;transform:translate(0,0) rotate(0deg)}92.571%{opacity:1;transform:translate(0,8px) rotate(30deg)}98.196%{opacity:0;transform:translate(-0px,187px) rotate(-400deg)}100.000%{opacity:0;transform:translate(-0px,187px) rotate(-400deg)}}
@keyframes rs-a78{0.000%{opacity:0;transform:translate(0,0) rotate(0deg)}92.773%{opacity:0;transform:translate(0,0) rotate(0deg)}93.398%{opacity:1;transform:translate(0,8px) rotate(30deg)}99.023%{opacity:0;transform:translate(15px,209px) rotate(321deg)}100.000%{opacity:0;transform:translate(15px,209px) rotate(321deg)}}
@keyframes rs-a79{0.000%{opacity:0;transform:translate(0,0) rotate(0deg)}93.279%{opacity:0;transform:translate(0,0) rotate(0deg)}93.904%{opacity:1;transform:translate(0,8px) rotate(30deg)}99.529%{opacity:0;transform:translate(15px,194px) rotate(-475deg)}100.000%{opacity:0;transform:translate(15px,194px) rotate(-475deg)}}
@keyframes rs-a80{0.000%{opacity:0;transform:translate(0,0) rotate(0deg)}93.173%{opacity:0;transform:translate(0,0) rotate(0deg)}93.798%{opacity:1;transform:translate(0,8px) rotate(30deg)}99.423%{opacity:0;transform:translate(-14px,179px) rotate(525deg)}100.000%{opacity:0;transform:translate(-14px,179px) rotate(525deg)}}
@keyframes rs-a81{0.000%{opacity:0;transform:translate(0,0) rotate(0deg)}92.600%{opacity:0;transform:translate(0,0) rotate(0deg)}93.225%{opacity:1;transform:translate(0,8px) rotate(30deg)}98.850%{opacity:0;transform:translate(-13px,169px) rotate(479deg)}100.000%{opacity:0;transform:translate(-13px,169px) rotate(479deg)}}
@keyframes rs-a82{0.000%{transform:rotate(0deg) scale(1)}12.500%{transform:rotate(20deg) scale(1.15)}25.000%{transform:rotate(0deg) scale(1)}37.500%{transform:rotate(20deg) scale(1.15)}50.000%{transform:rotate(0deg) scale(1)}62.500%{transform:rotate(20deg) scale(1.15)}75.000%{transform:rotate(0deg) scale(1)}87.500%{transform:rotate(20deg) scale(1.15)}100.000%{transform:rotate(0deg) scale(1)}}
@keyframes rs-a83{0.000%{transform:scaleX(0);opacity:0}1.875%{transform:scaleX(1);opacity:1}23.125%{transform:scaleX(1);opacity:1}25.000%{transform:scaleX(0);opacity:0}100.000%{transform:scaleX(0);opacity:0}}
@keyframes rs-a84{0.000%{transform:scaleX(0);opacity:0}25.000%{transform:scaleX(0);opacity:0}26.875%{transform:scaleX(1);opacity:1}48.125%{transform:scaleX(1);opacity:1}50.000%{transform:scaleX(0);opacity:0}100.000%{transform:scaleX(0);opacity:0}}
@keyframes rs-a85{0.000%{transform:scaleX(0);opacity:0}50.000%{transform:scaleX(0);opacity:0}51.875%{transform:scaleX(1);opacity:1}73.125%{transform:scaleX(1);opacity:1}75.000%{transform:scaleX(0);opacity:0}100.000%{transform:scaleX(0);opacity:0}}
@keyframes rs-a86{0.000%{transform:scaleX(0);opacity:0}75.000%{transform:scaleX(0);opacity:0}76.875%{transform:scaleX(1);opacity:1}98.125%{transform:scaleX(1);opacity:1}100.000%{transform:scaleX(0);opacity:0}}
.rs-a1{animation:rs-a1 16.0s linear infinite;transform-box:fill-box;transform-origin:center;}
.rs-a2{animation:rs-a2 16.0s ease-in-out infinite;}
.rs-a3{animation:rs-a3 16.0s ease infinite;}
.rs-a4{animation:rs-a4 16.0s ease-in-out infinite;}
.rs-a5{animation:rs-a5 16.0s cubic-bezier(.22,1,.36,1) infinite;}
.rs-a6{animation:rs-a6 16.0s linear infinite;}
.rs-a7{animation:rs-a7 16.0s linear infinite;transform-box:view-box;transform-origin:215px 186px;}
.rs-a8{animation:rs-a8 16.0s cubic-bezier(.22,1,.36,1) infinite;transform-box:fill-box;transform-origin:center;}
.rs-a9{animation:rs-a9 16.0s cubic-bezier(.22,1,.36,1) infinite;transform-box:fill-box;transform-origin:center;}
.rs-a10{animation:rs-a10 16.0s cubic-bezier(.22,1,.36,1) infinite;transform-box:fill-box;transform-origin:center;}
.rs-a11{animation:rs-a11 16.0s cubic-bezier(.22,1,.36,1) infinite;transform-box:fill-box;transform-origin:50% 100%;}
.rs-a12{animation:rs-a12 16.0s cubic-bezier(.22,1,.36,1) infinite;transform-box:fill-box;transform-origin:50% 100%;}
.rs-a13{animation:rs-a13 16.0s cubic-bezier(.22,1,.36,1) infinite;transform-box:fill-box;transform-origin:50% 100%;}
.rs-a14{animation:rs-a14 16.0s cubic-bezier(.22,1,.36,1) infinite;transform-box:fill-box;transform-origin:50% 100%;}
.rs-a15{animation:rs-a15 16.0s cubic-bezier(.22,1,.36,1) infinite;transform-box:fill-box;transform-origin:50% 100%;}
.rs-a16{animation:rs-a16 16.0s cubic-bezier(.22,1,.36,1) infinite;transform-box:fill-box;transform-origin:50% 100%;}
.rs-a17{animation:rs-a17 16.0s cubic-bezier(.22,1,.36,1) infinite;transform-box:fill-box;transform-origin:50% 100%;}
.rs-a18{animation:rs-a18 16.0s cubic-bezier(.22,1,.36,1) infinite;}
.rs-a19{animation:rs-a19 16.0s cubic-bezier(.22,1,.36,1) infinite;transform-box:fill-box;transform-origin:center;}
.rs-a20{animation:rs-a20 16.0s cubic-bezier(.22,1,.36,1) infinite;}
.rs-a21{animation:rs-a21 16.0s linear infinite;}
.rs-a22{animation:rs-a22 16.0s cubic-bezier(.22,1,.36,1) infinite;transform-box:fill-box;transform-origin:center;}
.rs-a23{animation:rs-a23 16.0s cubic-bezier(.22,1,.36,1) infinite;transform-box:fill-box;transform-origin:center;}
.rs-a24{animation:rs-a24 16.0s cubic-bezier(.22,1,.36,1) infinite;transform-box:fill-box;transform-origin:center;}
.rs-a25{animation:rs-a25 16.0s cubic-bezier(.22,1,.36,1) infinite;transform-box:fill-box;transform-origin:center;}
.rs-a26{animation:rs-a26 16.0s ease-in-out infinite;}
.rs-a27{animation:rs-a27 16.0s cubic-bezier(.65,0,.35,1) infinite;}
.rs-a28{animation:rs-a28 16.0s cubic-bezier(.65,0,.35,1) infinite;}
.rs-a29{animation:rs-a29 16.0s cubic-bezier(.22,1,.36,1) infinite;transform-box:fill-box;transform-origin:center;}
.rs-a30{animation:rs-a30 16.0s cubic-bezier(.22,1,.36,1) infinite;transform-box:fill-box;transform-origin:0% 50%;}
.rs-a31{animation:rs-a31 16.0s cubic-bezier(.22,1,.36,1) infinite;transform-box:fill-box;transform-origin:0% 50%;}
.rs-a32{animation:rs-a32 16.0s cubic-bezier(.22,1,.36,1) infinite;transform-box:fill-box;transform-origin:0% 50%;}
.rs-a33{animation:rs-a33 16.0s cubic-bezier(.22,1,.36,1) infinite;transform-box:fill-box;transform-origin:center;}
.rs-a34{animation:rs-a34 16.0s cubic-bezier(.22,1,.36,1) infinite;}
.rs-a35{animation:rs-a35 16.0s cubic-bezier(.45,0,.2,1) infinite;}
.rs-a36{animation:rs-a36 16.0s cubic-bezier(.45,0,.2,1) infinite;}
.rs-a37{animation:rs-a37 16.0s cubic-bezier(.45,0,.2,1) infinite;}
.rs-a38{animation:rs-a38 16.0s cubic-bezier(.22,1,.36,1) infinite;transform-box:fill-box;transform-origin:center;}
.rs-a39{animation:rs-a39 16.0s cubic-bezier(.45,0,.2,1) infinite;}
.rs-a40{animation:rs-a40 16.0s cubic-bezier(.22,1,.36,1) infinite;}
.rs-a41{animation:rs-a41 16.0s cubic-bezier(.45,0,.2,1) infinite;}
.rs-a42{animation:rs-a42 16.0s cubic-bezier(.22,1,.36,1) infinite;}
.rs-a43{animation:rs-a43 16.0s cubic-bezier(.22,1,.36,1) infinite;transform-box:fill-box;transform-origin:center;}
.rs-a44{animation:rs-a44 16.0s cubic-bezier(.22,1,.36,1) infinite;}
.rs-a45{animation:rs-a45 16.0s cubic-bezier(.65,0,.35,1) infinite;}
.rs-a46{animation:rs-a46 16.0s cubic-bezier(.65,0,.35,1) infinite;}
.rs-a47{animation:rs-a47 16.0s cubic-bezier(.65,0,.35,1) infinite;}
.rs-a48{animation:rs-a48 16.0s cubic-bezier(.65,0,.35,1) infinite;}
.rs-a49{animation:rs-a49 16.0s cubic-bezier(.65,0,.35,1) infinite;}
.rs-a50{animation:rs-a50 16.0s cubic-bezier(.65,0,.35,1) infinite;}
.rs-a51{animation:rs-a51 16.0s cubic-bezier(.65,0,.35,1) infinite;}
.rs-a52{animation:rs-a52 16.0s cubic-bezier(.22,1,.36,1) infinite;transform-box:fill-box;transform-origin:center;}
.rs-a53{animation:rs-a53 16.0s cubic-bezier(.22,1,.36,1) infinite;transform-box:fill-box;transform-origin:center;}
.rs-a54{animation:rs-a54 16.0s cubic-bezier(.22,1,.36,1) infinite;transform-box:fill-box;transform-origin:center;}
.rs-a55{animation:rs-a55 16.0s cubic-bezier(.22,1,.36,1) infinite;transform-box:fill-box;transform-origin:center;}
.rs-a56{animation:rs-a56 16.0s cubic-bezier(.22,1,.36,1) infinite;transform-box:fill-box;transform-origin:center;}
.rs-a57{animation:rs-a57 16.0s cubic-bezier(.22,1,.36,1) infinite;transform-box:fill-box;transform-origin:center;}
.rs-a58{animation:rs-a58 16.0s cubic-bezier(.22,1,.36,1) infinite;transform-box:fill-box;transform-origin:center;}
.rs-a59{animation:rs-a59 16.0s cubic-bezier(.22,1,.36,1) infinite;transform-box:fill-box;transform-origin:50% 100%;}
.rs-a60{animation:rs-a60 16.0s cubic-bezier(.22,1,.36,1) infinite;transform-box:fill-box;transform-origin:50% 100%;}
.rs-a61{animation:rs-a61 16.0s cubic-bezier(.22,1,.36,1) infinite;transform-box:fill-box;transform-origin:50% 100%;}
.rs-a62{animation:rs-a62 16.0s ease-out infinite;}
.rs-a63{animation:rs-a63 16.0s cubic-bezier(.22,1,.36,1) infinite;transform-box:view-box;transform-origin:428px 210px;}
.rs-a64{animation:rs-a64 16.0s cubic-bezier(.3,.6,.6,1) infinite;transform-box:fill-box;transform-origin:center;}
.rs-a65{animation:rs-a65 16.0s cubic-bezier(.3,.6,.6,1) infinite;transform-box:fill-box;transform-origin:center;}
.rs-a66{animation:rs-a66 16.0s cubic-bezier(.3,.6,.6,1) infinite;transform-box:fill-box;transform-origin:center;}
.rs-a67{animation:rs-a67 16.0s cubic-bezier(.3,.6,.6,1) infinite;transform-box:fill-box;transform-origin:center;}
.rs-a68{animation:rs-a68 16.0s cubic-bezier(.3,.6,.6,1) infinite;transform-box:fill-box;transform-origin:center;}
.rs-a69{animation:rs-a69 16.0s cubic-bezier(.3,.6,.6,1) infinite;transform-box:fill-box;transform-origin:center;}
.rs-a70{animation:rs-a70 16.0s cubic-bezier(.3,.6,.6,1) infinite;transform-box:fill-box;transform-origin:center;}
.rs-a71{animation:rs-a71 16.0s cubic-bezier(.3,.6,.6,1) infinite;transform-box:fill-box;transform-origin:center;}
.rs-a72{animation:rs-a72 16.0s cubic-bezier(.3,.6,.6,1) infinite;transform-box:fill-box;transform-origin:center;}
.rs-a73{animation:rs-a73 16.0s cubic-bezier(.3,.6,.6,1) infinite;transform-box:fill-box;transform-origin:center;}
.rs-a74{animation:rs-a74 16.0s cubic-bezier(.3,.6,.6,1) infinite;transform-box:fill-box;transform-origin:center;}
.rs-a75{animation:rs-a75 16.0s cubic-bezier(.3,.6,.6,1) infinite;transform-box:fill-box;transform-origin:center;}
.rs-a76{animation:rs-a76 16.0s cubic-bezier(.3,.6,.6,1) infinite;transform-box:fill-box;transform-origin:center;}
.rs-a77{animation:rs-a77 16.0s cubic-bezier(.3,.6,.6,1) infinite;transform-box:fill-box;transform-origin:center;}
.rs-a78{animation:rs-a78 16.0s cubic-bezier(.3,.6,.6,1) infinite;transform-box:fill-box;transform-origin:center;}
.rs-a79{animation:rs-a79 16.0s cubic-bezier(.3,.6,.6,1) infinite;transform-box:fill-box;transform-origin:center;}
.rs-a80{animation:rs-a80 16.0s cubic-bezier(.3,.6,.6,1) infinite;transform-box:fill-box;transform-origin:center;}
.rs-a81{animation:rs-a81 16.0s cubic-bezier(.3,.6,.6,1) infinite;transform-box:fill-box;transform-origin:center;}
.rs-a82{animation:rs-a82 16.0s ease-in-out infinite;transform-box:fill-box;transform-origin:center;}
.rs-a83{animation:rs-a83 16.0s cubic-bezier(.22,1,.36,1) infinite;transform-box:fill-box;transform-origin:center;}
.rs-a84{animation:rs-a84 16.0s cubic-bezier(.22,1,.36,1) infinite;transform-box:fill-box;transform-origin:center;}
.rs-a85{animation:rs-a85 16.0s cubic-bezier(.22,1,.36,1) infinite;transform-box:fill-box;transform-origin:center;}
.rs-a86{animation:rs-a86 16.0s cubic-bezier(.22,1,.36,1) infinite;transform-box:fill-box;transform-origin:center;}
.rs-paused *{animation-play-state:paused!important}
</style>
<circle class="rs-a1" cx="118" cy="408" r="48" fill="none" stroke="#8FA0CF" stroke-width="2.5" stroke-dasharray="7 7"/>
<rect x="452" y="38" width="118" height="96" rx="6" fill="#F5B82E" transform="rotate(7 511 86)"/>
<g class="rs-a2">
<path class="rs-a3" d="M152,84H574V406Q574,424 556,424H134V102Q134,84 152,84Z" fill="#1E46A0"/>
<path d="M138,70H560V392Q560,410 542,410H120V88Q120,70 138,70Z" fill="#FFFDF8" stroke="#1F1D1B" stroke-opacity=".14" stroke-width="1.5"/>
<circle class="rs-a4" cx="146" cy="94" r="5" fill="#4E9A3A"/>
<rect x="160" y="91.5" width="70" height="5" rx="2.5" fill="#E7E2D6"/>
<line x1="120" y1="112" x2="560" y2="112" stroke="#1F1D1B" stroke-opacity=".08" stroke-width="1.5"/>
<g class="rs-a5">
<circle cx="215" cy="186" r="46" fill="none" stroke="#E7E2D6" stroke-width="11"/>
<circle class="rs-a6" cx="215" cy="186" r="46" fill="none" stroke="#CF2A2A" stroke-width="11" stroke-linecap="round" stroke-dasharray="289.0" transform="rotate(-90 215 186)"/>
<line class="rs-a7" x1="215" y1="186" x2="215" y2="156" stroke="#1F1D1B" stroke-width="4" stroke-linecap="round"/>
<circle cx="215" cy="186" r="6" fill="#1F1D1B"/>
<rect x="160" y="255" width="140" height="26" rx="6" fill="#F4F0E6"/>
<rect x="196" y="265.5" width="82.8" height="5" rx="2.5" fill="#D8D2C4"/>
<g class="rs-a8"><circle cx="178" cy="268" r="8" fill="#4E9A3A"/><path d="M174.4,268.16 L177.2,271.04 L182.0,265.2" fill="none" stroke="#fff" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"/></g>
<rect x="160" y="289" width="140" height="26" rx="6" fill="#F4F0E6"/>
<rect x="196" y="299.5" width="63.0" height="5" rx="2.5" fill="#D8D2C4"/>
<g class="rs-a9"><circle cx="178" cy="302" r="8" fill="#4E9A3A"/><path d="M174.4,302.16 L177.2,305.04 L182.0,299.2" fill="none" stroke="#fff" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"/></g>
<rect x="160" y="323" width="140" height="26" rx="6" fill="#F4F0E6"/>
<rect x="196" y="333.5" width="93.60000000000001" height="5" rx="2.5" fill="#D8D2C4"/>
<g class="rs-a10"><circle cx="178" cy="336" r="8" fill="#4E9A3A"/><path d="M174.4,336.16 L177.2,339.04 L182.0,333.2" fill="none" stroke="#fff" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"/></g>
<rect class="rs-a11" x="326" y="268" width="22" height="92" rx="3" fill="#C5CEE4"/>
<rect class="rs-a12" x="356" y="232" width="22" height="128" rx="3" fill="#C5CEE4"/>
<rect class="rs-a13" x="386" y="250" width="22" height="110" rx="3" fill="#C5CEE4"/>
<rect class="rs-a14" x="416" y="288" width="22" height="72" rx="3" fill="#C5CEE4"/>
<rect class="rs-a15" x="446" y="258" width="22" height="102" rx="3" fill="#C5CEE4"/>
<rect class="rs-a16" x="476" y="210" width="22" height="150" rx="3" fill="#CF2A2A"/>
<rect class="rs-a17" x="506" y="242" width="22" height="118" rx="3" fill="#1E46A0"/>
<line class="rs-a18" x1="320" y1="202" x2="534" y2="202" stroke="#CF2A2A" stroke-width="2" stroke-dasharray="200" />
<line x1="320" y1="364" x2="534" y2="364" stroke="#1F1D1B" stroke-opacity=".15" stroke-width="1.5"/>
<g class="rs-a19"><circle cx="512" cy="146" r="17" fill="#F5B82E" stroke="#1F1D1B" stroke-width="2"/><path d="M512,136 l3,6.5 7,.8 -5.2,4.8 1.4,7 -6.2,-3.5 -6.2,3.5 1.4,-7 -5.2,-4.8 7,-.8z" fill="#1F1D1B"/></g>
</g>
<g class="rs-a20">
<rect x="150" y="126" width="222" height="262" rx="10" fill="#EEF1F8"/>
<line x1="172" y1="126" x2="172" y2="388" stroke="#DCE2EF" stroke-width="1"/>
<line x1="200" y1="126" x2="200" y2="388" stroke="#DCE2EF" stroke-width="1"/>
<line x1="228" y1="126" x2="228" y2="388" stroke="#DCE2EF" stroke-width="1"/>
<line x1="256" y1="126" x2="256" y2="388" stroke="#DCE2EF" stroke-width="1"/>
<line x1="284" y1="126" x2="284" y2="388" stroke="#DCE2EF" stroke-width="1"/>
<line x1="312" y1="126" x2="312" y2="388" stroke="#DCE2EF" stroke-width="1"/>
<line x1="340" y1="126" x2="340" y2="388" stroke="#DCE2EF" stroke-width="1"/>
<line x1="368" y1="126" x2="368" y2="388" stroke="#DCE2EF" stroke-width="1"/>
<line x1="150" y1="150" x2="372" y2="150" stroke="#DCE2EF" stroke-width="1"/>
<line x1="150" y1="178" x2="372" y2="178" stroke="#DCE2EF" stroke-width="1"/>
<line x1="150" y1="206" x2="372" y2="206" stroke="#DCE2EF" stroke-width="1"/>
<line x1="150" y1="234" x2="372" y2="234" stroke="#DCE2EF" stroke-width="1"/>
<line x1="150" y1="262" x2="372" y2="262" stroke="#DCE2EF" stroke-width="1"/>
<line x1="150" y1="290" x2="372" y2="290" stroke="#DCE2EF" stroke-width="1"/>
<line x1="150" y1="318" x2="372" y2="318" stroke="#DCE2EF" stroke-width="1"/>
<line x1="150" y1="346" x2="372" y2="346" stroke="#DCE2EF" stroke-width="1"/>
<line x1="150" y1="374" x2="372" y2="374" stroke="#DCE2EF" stroke-width="1"/>
<path d="M185,360 L185,250 L275,250 L275,168 L345,168" fill="none" stroke="#9AA6C8" stroke-width="3" stroke-dasharray="6 7" stroke-linejoin="round"/>
<path class="rs-a21" d="M185,360 L185,250 L275,250 L275,168 L345,168" fill="none" stroke="#CF2A2A" stroke-width="5" stroke-linecap="round" stroke-linejoin="round" stroke-dasharray="352" stroke-dashoffset="0"/>
<circle cx="185" cy="250" r="10" fill="#fff" stroke="#1F1D1B" stroke-width="2"/>
<g class="rs-a22"><circle cx="185" cy="250" r="10" fill="#4E9A3A"/><path d="M180.5,250.2 L184.0,253.8 L190.0,246.5" fill="none" stroke="#fff" stroke-width="3.2" stroke-linecap="round" stroke-linejoin="round"/></g>
<circle cx="275" cy="250" r="10" fill="#fff" stroke="#1F1D1B" stroke-width="2"/>
<g class="rs-a23"><circle cx="275" cy="250" r="10" fill="#4E9A3A"/><path d="M270.5,250.2 L274.0,253.8 L280.0,246.5" fill="none" stroke="#fff" stroke-width="3.2" stroke-linecap="round" stroke-linejoin="round"/></g>
<circle cx="275" cy="168" r="10" fill="#fff" stroke="#1F1D1B" stroke-width="2"/>
<g class="rs-a24"><circle cx="275" cy="168" r="10" fill="#4E9A3A"/><path d="M270.5,168.2 L274.0,171.8 L280.0,164.5" fill="none" stroke="#fff" stroke-width="3.2" stroke-linecap="round" stroke-linejoin="round"/></g>
<circle cx="345" cy="168" r="10" fill="#fff" stroke="#1F1D1B" stroke-width="2"/>
<g class="rs-a25"><circle cx="345" cy="168" r="10" fill="#4E9A3A"/><path d="M340.5,168.2 L344.0,171.8 L350.0,164.5" fill="none" stroke="#fff" stroke-width="3.2" stroke-linecap="round" stroke-linejoin="round"/></g>
<rect x="169" y="356" width="32" height="20" rx="4" fill="none" stroke="#1F1D1B" stroke-opacity=".35" stroke-width="2" stroke-dasharray="4 4"/>
<g class="rs-a26" style="transform:translate(345px,168px) rotate(90deg)"><rect x="-17" y="-10" width="6" height="20" rx="2" fill="#1F1D1B"/><rect x="11" y="-10" width="6" height="20" rx="2" fill="#1F1D1B"/><rect x="-13" y="-15" width="26" height="30" rx="6" fill="#1E46A0" stroke="#1F1D1B" stroke-width="2"/><circle cx="-5" cy="-7" r="2.6" fill="#fff"/><circle cx="5" cy="-7" r="2.6" fill="#fff"/><rect x="-6" y="3" width="12" height="4" rx="2" fill="#F5B82E"/></g>
<rect x="390" y="126" width="146" height="128" rx="10" fill="#F4F0E6"/>
<line x1="402" y1="160" x2="524" y2="160" stroke="#E2DCCD" stroke-width="1"/>
<line x1="402" y1="190" x2="524" y2="190" stroke="#E2DCCD" stroke-width="1"/>
<line x1="402" y1="220" x2="524" y2="220" stroke="#E2DCCD" stroke-width="1"/>
<path class="rs-a27" d="M402,228 L426,214 L450,220 L474,196 L498,204 L524,182" fill="none" stroke="#C5CEE4" stroke-width="4" stroke-linecap="round" stroke-linejoin="round" stroke-dasharray="160"/>
<path class="rs-a28" d="M402,222 L426,196 L450,200 L474,168 L498,160 L524,140" fill="none" stroke="#CF2A2A" stroke-width="4" stroke-linecap="round" stroke-linejoin="round" stroke-dasharray="170"/>
<circle class="rs-a29" cx="524" cy="140" r="6" fill="#CF2A2A" stroke="#fff" stroke-width="2"/>
<circle cx="402" cy="279" r="6" fill="#C5CEE4"/>
<rect x="414" y="272" width="120" height="14" rx="7" fill="#EEEAE0"/>
<rect class="rs-a30" x="414" y="272" width="84" height="14" rx="7" fill="#C5CEE4"/>
<circle cx="402" cy="315" r="6" fill="#1E46A0"/>
<rect x="414" y="308" width="120" height="14" rx="7" fill="#EEEAE0"/>
<rect class="rs-a31" x="414" y="308" width="122" height="14" rx="7" fill="#1E46A0"/>
<circle cx="402" cy="351" r="6" fill="#C5CEE4"/>
<rect x="414" y="344" width="120" height="14" rx="7" fill="#EEEAE0"/>
<rect class="rs-a32" x="414" y="344" width="100" height="14" rx="7" fill="#C5CEE4"/>
<g class="rs-a33"><circle cx="530" cy="120" r="16" fill="#4E9A3A" stroke="#1F1D1B" stroke-width="2"/><path d="M523,120 l5,5 9,-10" fill="none" stroke="#fff" stroke-width="3.4" stroke-linecap="round" stroke-linejoin="round"/></g>
</g>
<g class="rs-a34">
<rect x="150" y="126" width="122" height="262" rx="10" fill="#F4F0E6"/>
<rect x="162" y="140" width="38" height="7" rx="3.5" fill="#CF2A2A"/>
<circle cx="258" cy="143.5" r="5" fill="#DDD6C6"/>
<rect x="280" y="126" width="122" height="262" rx="10" fill="#F4F0E6"/>
<rect x="292" y="140" width="38" height="7" rx="3.5" fill="#F5B82E"/>
<circle cx="388" cy="143.5" r="5" fill="#DDD6C6"/>
<rect x="410" y="126" width="122" height="262" rx="10" fill="#F4F0E6"/>
<rect x="422" y="140" width="38" height="7" rx="3.5" fill="#1E46A0"/>
<circle cx="518" cy="143.5" r="5" fill="#DDD6C6"/>
<g class="rs-a35"><rect x="163" y="215" width="102" height="42" rx="7" fill="#1F1D1B" fill-opacity=".12"/><rect x="160" y="212" width="102" height="42" rx="7" fill="#fff" stroke="#1F1D1B" stroke-opacity=".18" stroke-width="1.5"/><rect x="170" y="220" width="22" height="5" rx="2.5" fill="#F5B82E"/><rect x="170" y="230" width="64" height="5" rx="2.5" fill="#D8D2C4"/><rect x="170" y="239" width="44" height="5" rx="2.5" fill="#D8D2C4"/><circle cx="248" cy="240" r="7" fill="#1E46A0" stroke="#fff" stroke-width="2"/><rect x="163" y="267" width="102" height="42" rx="7" fill="#1F1D1B" fill-opacity=".12"/><rect x="160" y="264" width="102" height="42" rx="7" fill="#fff" stroke="#1F1D1B" stroke-opacity=".18" stroke-width="1.5"/><rect x="170" y="276" width="64" height="5" rx="2.5" fill="#D8D2C4"/><rect x="170" y="285" width="44" height="5" rx="2.5" fill="#D8D2C4"/><circle cx="248" cy="292" r="7" fill="#4E9A3A" stroke="#fff" stroke-width="2"/></g>
<g class="rs-a36" style="transform-box:fill-box;transform-origin:center"><rect x="163" y="319" width="102" height="42" rx="7" fill="#1F1D1B" fill-opacity=".12"/><rect x="160" y="316" width="102" height="42" rx="7" fill="#fff" stroke="#1F1D1B" stroke-opacity=".18" stroke-width="1.5"/><rect x="170" y="328" width="52" height="5" rx="2.5" fill="#D8D2C4"/><rect x="170" y="337" width="70" height="5" rx="2.5" fill="#D8D2C4"/><circle cx="248" cy="344" r="7" fill="#7B5CC4" stroke="#fff" stroke-width="2"/><circle cx="262" cy="316" r="11" fill="#F5B82E" stroke="#1F1D1B" stroke-width="2"/><path d="M258,319 h8 M259,322 h6" stroke="#1F1D1B" stroke-width="1.8" stroke-linecap="round"/><circle cx="262" cy="313" r="4" fill="#fff"/></g>
<g class="rs-a37"><rect x="293" y="215" width="102" height="42" rx="7" fill="#1F1D1B" fill-opacity=".12"/><rect x="290" y="212" width="102" height="42" rx="7" fill="#fff" stroke="#1F1D1B" stroke-opacity=".18" stroke-width="1.5"/><rect x="300" y="224" width="64" height="5" rx="2.5" fill="#D8D2C4"/><rect x="300" y="233" width="44" height="5" rx="2.5" fill="#D8D2C4"/><circle cx="378" cy="240" r="7" fill="#F5B82E" stroke="#fff" stroke-width="2"/></g>
<rect x="423" y="163" width="102" height="42" rx="7" fill="#1F1D1B" fill-opacity=".12"/><rect x="420" y="160" width="102" height="42" rx="7" fill="#fff" stroke="#1F1D1B" stroke-opacity=".18" stroke-width="1.5"/><rect x="430" y="168" width="22" height="5" rx="2.5" fill="#4E9A3A"/><rect x="430" y="178" width="64" height="5" rx="2.5" fill="#D8D2C4"/><rect x="430" y="187" width="44" height="5" rx="2.5" fill="#D8D2C4"/><circle cx="508" cy="188" r="7" fill="#CF2A2A" stroke="#fff" stroke-width="2"/>
<g class="rs-a38"><circle cx="516" cy="162" r="8" fill="#4E9A3A"/><path d="M512.4,162.16 L515.2,165.04 L520.0,159.2" fill="none" stroke="#fff" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"/></g>
<g class="rs-a39" style="transform-box:view-box;transform-origin:211px 181px"><rect x="163" y="163" width="102" height="42" rx="7" fill="#1F1D1B" fill-opacity=".12"/><rect x="160" y="160" width="102" height="42" rx="7" fill="#fff" stroke="#1F1D1B" stroke-opacity=".18" stroke-width="1.5"/><rect x="170" y="168" width="22" height="5" rx="2.5" fill="#CF2A2A"/><rect x="170" y="178" width="70" height="5" rx="2.5" fill="#D8D2C4"/><rect x="170" y="187" width="38" height="5" rx="2.5" fill="#D8D2C4"/><circle cx="248" cy="188" r="7" fill="#F5B82E" stroke="#fff" stroke-width="2"/><g class="rs-a40" transform="translate(224,180)"><path d="M0,0 L0,17 L4.5,13 L7.5,20 L10.5,18.6 L7.6,12 L13,12 Z" fill="#fff" stroke="#1F1D1B" stroke-width="1.8" stroke-linejoin="round"/></g></g>
<g class="rs-a41" style="transform-box:view-box;transform-origin:341px 181px"><rect x="293" y="163" width="102" height="42" rx="7" fill="#1F1D1B" fill-opacity=".12"/><rect x="290" y="160" width="102" height="42" rx="7" fill="#fff" stroke="#1F1D1B" stroke-opacity=".18" stroke-width="1.5"/><rect x="300" y="168" width="22" height="5" rx="2.5" fill="#F5B82E"/><rect x="300" y="178" width="58" height="5" rx="2.5" fill="#D8D2C4"/><rect x="300" y="187" width="66" height="5" rx="2.5" fill="#D8D2C4"/><circle cx="378" cy="188" r="7" fill="#1E46A0" stroke="#fff" stroke-width="2"/><g class="rs-a42" transform="translate(354,180)"><path d="M0,0 L0,17 L4.5,13 L7.5,20 L10.5,18.6 L7.6,12 L13,12 Z" fill="#fff" stroke="#1F1D1B" stroke-width="1.8" stroke-linejoin="round"/></g></g>
<g class="rs-a43"><circle cx="516" cy="214" r="8" fill="#4E9A3A"/><path d="M512.4,214.16 L515.2,217.04 L520.0,211.2" fill="none" stroke="#fff" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"/></g>
</g>
<g class="rs-a44">
<path class="rs-a45" d="M186,150 H214 V178 H232" fill="none" stroke="#CF2A2A" stroke-width="4" stroke-linejoin="round" stroke-linecap="round" stroke-dasharray="74"/>
<path class="rs-a46" d="M186,206 H214 V178" fill="none" stroke="#C5CEE4" stroke-width="4" stroke-linejoin="round" stroke-linecap="round" stroke-dasharray="56"/>
<path class="rs-a47" d="M186,290 H214 V318 H232" fill="none" stroke="#C5CEE4" stroke-width="4" stroke-linejoin="round" stroke-linecap="round" stroke-dasharray="74"/>
<path class="rs-a48" d="M186,346 H214 V318" fill="none" stroke="#C5CEE4" stroke-width="4" stroke-linejoin="round" stroke-linecap="round" stroke-dasharray="56"/>
<path class="rs-a49" d="M246,178 H262 V248 H282" fill="none" stroke="#CF2A2A" stroke-width="4" stroke-linejoin="round" stroke-linecap="round" stroke-dasharray="106"/>
<path class="rs-a50" d="M246,318 H262 V248" fill="none" stroke="#C5CEE4" stroke-width="4" stroke-linejoin="round" stroke-linecap="round" stroke-dasharray="86"/>
<path class="rs-a51" d="M296,248 H318" fill="none" stroke="#CF2A2A" stroke-width="4" stroke-linejoin="round" stroke-linecap="round" stroke-dasharray="22"/>
<g class="rs-a52"><circle cx="172" cy="150" r="13" fill="#CF2A2A" stroke="#1F1D1B" stroke-width="2"/><circle cx="172" cy="147" r="4" fill="#fff"/><path d="M165.5,157.5 q6.5,-8 13,0" fill="#fff"/></g>
<g class="rs-a53"><circle cx="172" cy="206" r="13" fill="#1E46A0" stroke="#1F1D1B" stroke-width="2"/><circle cx="172" cy="203" r="4" fill="#fff"/><path d="M165.5,213.5 q6.5,-8 13,0" fill="#fff"/></g>
<g class="rs-a54"><circle cx="172" cy="290" r="13" fill="#F5B82E" stroke="#1F1D1B" stroke-width="2"/><circle cx="172" cy="287" r="4" fill="#fff"/><path d="M165.5,297.5 q6.5,-8 13,0" fill="#fff"/></g>
<g class="rs-a55"><circle cx="172" cy="346" r="13" fill="#4E9A3A" stroke="#1F1D1B" stroke-width="2"/><circle cx="172" cy="343" r="4" fill="#fff"/><path d="M165.5,353.5 q6.5,-8 13,0" fill="#fff"/></g>
<g class="rs-a56"><circle cx="239" cy="178" r="8" fill="#CF2A2A" stroke="#1F1D1B" stroke-width="2"/></g>
<g class="rs-a57"><circle cx="239" cy="318" r="8" fill="#1E46A0" stroke="#1F1D1B" stroke-width="2"/></g>
<g class="rs-a58"><circle cx="289" cy="248" r="8" fill="#CF2A2A" stroke="#1F1D1B" stroke-width="2"/></g>
<g class="rs-a59"><rect x="334" y="310" width="60" height="74" rx="5" fill="#1E46A0" stroke="#1F1D1B" stroke-width="2"/><rect x="354" y="324" width="20" height="5" rx="2.5" fill="#fff" fill-opacity=".7"/></g>
<g class="rs-a60"><rect x="398" y="268" width="60" height="116" rx="5" fill="#CF2A2A" stroke="#1F1D1B" stroke-width="2"/><rect x="418" y="282" width="20" height="5" rx="2.5" fill="#fff" fill-opacity=".7"/></g>
<g class="rs-a61"><rect x="462" y="334" width="60" height="50" rx="5" fill="#F5B82E" stroke="#1F1D1B" stroke-width="2"/><rect x="482" y="348" width="20" height="5" rx="2.5" fill="#fff" fill-opacity=".7"/></g>
<line x1="326" y1="384" x2="530" y2="384" stroke="#1F1D1B" stroke-width="2.5" stroke-linecap="round"/>
<g class="rs-a62"><path d="M412,194 q-16,0 -16,14 q0,14 18,16" fill="none" stroke="#1F1D1B" stroke-width="4"/><path d="M444,194 q16,0 16,14 q0,14 -18,16" fill="none" stroke="#1F1D1B" stroke-width="4"/><path d="M410,188 h36 v14 q0,24 -18,28 q-18,-4 -18,-28z" fill="#F5B82E" stroke="#1F1D1B" stroke-width="2.5"/><rect x="424" y="230" width="8" height="14" fill="#F5B82E" stroke="#1F1D1B" stroke-width="2"/><rect x="414" y="242" width="28" height="10" rx="2" fill="#1F1D1B"/><path d="M420,196 v12" stroke="#fff" stroke-width="3" stroke-linecap="round" stroke-opacity=".8"/></g>
<g class="rs-a63"><line x1="463.1" y1="224.5" x2="476.0" y2="229.9" stroke="#1F1D1B" stroke-width="3" stroke-linecap="round"/><line x1="442.5" y1="245.1" x2="447.9" y2="258.0" stroke="#1F1D1B" stroke-width="3" stroke-linecap="round"/><line x1="413.5" y1="245.1" x2="408.1" y2="258.0" stroke="#1F1D1B" stroke-width="3" stroke-linecap="round"/><line x1="392.9" y1="224.5" x2="380.0" y2="229.9" stroke="#1F1D1B" stroke-width="3" stroke-linecap="round"/><line x1="392.9" y1="195.5" x2="380.0" y2="190.1" stroke="#1F1D1B" stroke-width="3" stroke-linecap="round"/><line x1="413.5" y1="174.9" x2="408.1" y2="162.0" stroke="#1F1D1B" stroke-width="3" stroke-linecap="round"/><line x1="442.5" y1="174.9" x2="447.9" y2="162.0" stroke="#1F1D1B" stroke-width="3" stroke-linecap="round"/><line x1="463.1" y1="195.5" x2="476.0" y2="190.1" stroke="#1F1D1B" stroke-width="3" stroke-linecap="round"/></g>
<g class="rs-a64"><circle cx="391" cy="124" r="4.5" fill="#CF2A2A"/></g>
<g class="rs-a65"><rect x="448" y="120" width="8" height="12" rx="1.5" fill="#1E46A0"/></g>
<g class="rs-a66"><rect x="340" y="120" width="8" height="12" rx="1.5" fill="#F5B82E"/></g>
<g class="rs-a67"><circle cx="448" cy="124" r="4.5" fill="#4E9A3A"/></g>
<g class="rs-a68"><rect x="509" y="120" width="8" height="12" rx="1.5" fill="#CF2A2A"/></g>
<g class="rs-a69"><rect x="470" y="120" width="8" height="12" rx="1.5" fill="#1E46A0"/></g>
<g class="rs-a70"><circle cx="334" cy="124" r="4.5" fill="#F5B82E"/></g>
<g class="rs-a71"><rect x="523" y="120" width="8" height="12" rx="1.5" fill="#4E9A3A"/></g>
<g class="rs-a72"><rect x="446" y="120" width="8" height="12" rx="1.5" fill="#CF2A2A"/></g>
<g class="rs-a73"><circle cx="346" cy="124" r="4.5" fill="#1E46A0"/></g>
<g class="rs-a74"><rect x="532" y="120" width="8" height="12" rx="1.5" fill="#F5B82E"/></g>
<g class="rs-a75"><rect x="429" y="120" width="8" height="12" rx="1.5" fill="#4E9A3A"/></g>
<g class="rs-a76"><circle cx="466" cy="124" r="4.5" fill="#CF2A2A"/></g>
<g class="rs-a77"><rect x="467" y="120" width="8" height="12" rx="1.5" fill="#1E46A0"/></g>
<g class="rs-a78"><rect x="368" y="120" width="8" height="12" rx="1.5" fill="#F5B82E"/></g>
<g class="rs-a79"><circle cx="338" cy="124" r="4.5" fill="#4E9A3A"/></g>
<g class="rs-a80"><rect x="381" y="120" width="8" height="12" rx="1.5" fill="#CF2A2A"/></g>
<g class="rs-a81"><rect x="359" y="120" width="8" height="12" rx="1.5" fill="#1E46A0"/></g>
</g>
</g>
<path class="rs-a82" d="M126,30 Q130,56 152,60 Q130,64 126,90 Q122,64 100,60 Q122,56 126,30Z" fill="#F5B82E" stroke="#1F1D1B" stroke-width="3" stroke-linejoin="round"/>
<circle cx="301.0" cy="462" r="4" fill="#1F1D1B" fill-opacity=".18"/>
<rect class="rs-a83" x="291.0" y="458" width="20" height="8" rx="4" fill="#CF2A2A"/>
<circle cx="327.0" cy="462" r="4" fill="#1F1D1B" fill-opacity=".18"/>
<rect class="rs-a84" x="317.0" y="458" width="20" height="8" rx="4" fill="#CF2A2A"/>
<circle cx="353.0" cy="462" r="4" fill="#1F1D1B" fill-opacity=".18"/>
<rect class="rs-a85" x="343.0" y="458" width="20" height="8" rx="4" fill="#CF2A2A"/>
<circle cx="379.0" cy="462" r="4" fill="#1F1D1B" fill-opacity=".18"/>
<rect class="rs-a86" x="369.0" y="458" width="20" height="8" rx="4" fill="#CF2A2A"/>
</svg>
`;

export default function RoboStageOverview({ className = "" }: { className?: string }) {
  const [ref, visible] = useInView<HTMLDivElement>({ once: false, margin: "100px 0px", threshold: 0 });
  const box = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    const el = box.current;
    if (!el) return;
    const sync = () =>
      el.classList.toggle("rs-paused", !visible || document.visibilityState !== "visible" || prefersReducedMotion());
    sync();
    document.addEventListener("visibilitychange", sync);
    return () => document.removeEventListener("visibilitychange", sync);
  }, [visible]);

  return (
    <div
      ref={(node) => {
        ref.current = node;
        box.current = node;
      }}
      aria-hidden="true"
      // Começa pausado (o servidor não sabe se está na tela); o efeito solta.
      className={`rs-paused w-full ${className}`}
      dangerouslySetInnerHTML={{ __html: SVG }}
    />
  );
}
