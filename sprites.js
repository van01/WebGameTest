// Draw each pixel pattern once. The title, combat and inventory share these bitmaps.
const sprites = (() => {
    const images = new Map();
    const colors = {
        x: '#100f1e', w: '#ffefc3', s: '#a4c0d2', b: '#4e6482', d: '#282f4b',
        g: '#f7b64c', o: '#a86124', f: '#713413', r: '#cf3225', h: '#ff6643',
        a: '#6b1427', p: '#fec18e', c: '#5ee9ef', t: '#23729c'
    };
    function add(id, rows, palette = {}) {
        const bitmap = document.createElement('canvas');
        bitmap.width = bitmap.height = 16;
        const pen = bitmap.getContext('2d');
        rows.trim().split(/\s+/).forEach((line,y) => {
            for (let x = 0; x < line.length; x++) {
                if (line[x] === '.') continue;
                pen.fillStyle = palette[line[x]] || colors[line[x]];
                pen.fillRect(x,y,1,1);
            }
        });
        images.set(id, bitmap);
    }
    const hood = `
        ......xxxxx.....
        .....xhhrrrx....
        ....xhrrrrrax...
        ...xhrraaxrrrx..
        ...xraxdddxhrx..
        ..xraxpxxxpxrax.
        ..xraxpwxwpxrax.
        ..xraaxpppxarax.
        .xarrhhaaaarrx..
        .xaxxsggggsxxx..
        .xaxpsbggbspxx..
        xraxpxbbbbxpxgx.
        xraaxgoggogxgsx.
        xaxxdxxxxxdxsx..
        xx.xsbx..xbsx...
        ...xxxx..xxxx...`;
    add('hunter', hood);
    add('knight', hood, { h:colors.w,r:colors.s,a:colors.b, s:colors.g });
    add('rogue', hood, { h:'#78e7c8',r:'#23937a',a:'#164352' });
    add('cleric', hood, { h:'#ffffff',r:colors.w,a:colors.o });
    add('storm', hood, { h:'#ffbfec',r:'#b061cc',a:'#553572' });
    add('frost', hood, { h:'#ffffff',r:colors.c,a:colors.t });
    add('castle', `
        .......g........
        .......ggg......
        .......o........
        ..g...bsb....g..
        .ggg..sws...ggg.
        .ror.bsssb..ror.
        boooobsxsbbsooob
        .swb..sxs...swb.
        .ssb..bsb...ssb.
        .bxbwsbwbwsbbxb.
        .bsbssssssssbsb.
        .bsbssgggsbsbsb.
        .bsbsgxxxfbbsbb.
        .bbbdoxxxfbbbbb.
        bddbdoxxxfdbdbbd
        ................`);
    add('swords', `
        ................
        .www........www.
        .wsww......wwsw.
        .bwssw....wsswb.
        ..bwsbw..wsbwb..
        ...bwsbwssbwb...
        ....bwsbsbwb....
        ..g..bwsbwb..g..
        .wg...bwsb..gwg.
        ..gg.bsswsb.gg..
        ...ggswbbwsgg...
        ...oggb..bggg...
        ..of.gg..gg.fo..
        .wg...g..g...gw.
        .go..........og.
        ................`);
    add('gold', `
        ................
        ................
        .....gggggg.....
        ...ggwwwwwggg...
        ..gwgggooogggf..
        ..gwgoggggogof..
        ..gwgooggfogof..
        ..gggooggfogof..
        ..gggooggfogof..
        ..oggooggooggf..
        ..oggggoogggof..
        ...oggwwgggof...
        ....foooooff....
        ......ffff......
        ................`);
    add('skull', `
        ................
        ....xxxxxxxx....
        ...xwwwwwwssx...
        ..xwwwwwwwwssx..
        .xwwwwwwwwwwsbx.
        .xwwwwwwwwwwsbx.
        .xwsxxxwwxxxwbx.
        .xwxxxxssxxxxbx.
        .xsxrrxssxrrxbx.
        ..xssswxxwssbx..
        ...xxswsswsxx...
        ....xbsbsbsx....
        ....xsssssbx....
        .....xxxxxx.....
        ................`);
    add('bat', `
        ................
        .xx..........xx.
        xhbxx.x..x.xxbrx
        xabbxxrxxrxxbbax
        xadddbbbbbbdddax
        xabdxxbbbbxxdbax
        xaxxxdghhgdxxxax
        xx..xdbbbbdx..xx
        x...xdwbbwdx...x
        .....xdrrdx.....
        ......xxxx......`, { a:'#4d2e69',b:'#9966bb',h:'#dc97ff',r:'#ac7acd' });
    add('demon', `
        .wx..........xw.
        .gx..........xg.
        .ogx..xxxx..xgo.
        .xggxxhrrrxxggx.
        ..xghhrrrrragx..
        ...xhraaaaarx...
        ..xrrxxxxxxarx..
        ..xraxwggwxxax..
        .xraxaxrrxaxrax.
        .xaxgrhaargxxax.
        ..xxaaxggxaaxx..
        ...xaxraarxax...
        ....xaraarax....
        .....xraarx.....
        ......xrax......
        .......xx.......`);
    add('boss_mid', `
        .......wg.......
        ...g..xggx..g...
        ...hggggggggh...
        ..xrhgogggohhx..
        ..xaaxxxxxxaax..
        .xraxxcxxcxxarx.
        .xraxccxxccxarx.
        xraaxxxxxxxxaarx
        xxxgggwggggggxxx
        .xraaxghhgxaarx.
        xraaxaxggxaxaarx
        xaxxaaxrrxaaxxax
        xx.xaaxrrxaax.xx
        ..xaarxhhxraax..
        .xxaxraxxaraxxx.
        ...x..x..x..x...`,{ a:'#41245e',r:'#884eb4',h:'#d291f8' });
    add('boss_final', `
        wx.....gg.....xw
        ogx.g.xggx.g.xgo
        xwgxggghhgggxgwx
        .xggoxggggxoggx.
        ..xrrxxxxxxrrx..
        .xrraxwxxwxarrx.
        .xxraxghhgxarxx.
        xrgxxaxwwxaxxgrx
        gggbaaxxxxaabggg
        xabbgggwwgggbbax
        .xraxbxggxbxarx.
        xraxxaxggxaxxarx
        xaxxraxggxarxxax
        xx.xraxrrxarx.xx
        ..xraaxhhxaarx..
        .xxaxxx..xxxaxx.`);
    add('brazier', `
        .......h........
        ......hh..r.....
        ......gh..r.....
        ....r.ghhrh.....
        ....rhggghhr....
        ...rhhgwgghr....
        ...rhgwwwggh....
        ...hggwwwggh....
        ..xgggggggggx...
        ..xdooofooodx...
        ...xbbdodbbx....
        ....xxbdbxx.....
        ......xox.......
        .....xbdbx......
        ....xbbdbbx.....
        ....xxxxxxx.....`);
    return images;
})();

function pixelIcon(id) {
    const icon = document.createElement('canvas');
    icon.className = 'sprite';
    icon.setAttribute('aria-hidden', 'true');
    icon.width = icon.height = 16;
    icon.getContext('2d').drawImage(sprites.get(id), 0, 0);
    return icon;
}

const torchGlow = document.createElement('canvas');
torchGlow.width = torchGlow.height = 256;
const light = torchGlow.getContext('2d');
const gradient = light.createRadialGradient(128, 126, 3, 128, 128, 128);
gradient.addColorStop(0, '#ffbd58bc');
gradient.addColorStop(.2, '#ff812855');
gradient.addColorStop(1, '#fa6e0800');
light.fillStyle = gradient;
light.fillRect(0, 0, 256, 256);

const floorSeal = document.createElement('canvas');
floorSeal.width = floorSeal.height = 320;
const seal = floorSeal.getContext('2d');
seal.translate(160, 160);
seal.strokeStyle = '#96805866';
seal.lineWidth = 2;
for (const radius of [82, 84, 99, 126, 134]) {
    seal.beginPath();
    seal.arc(0, 0, radius, 0, Math.PI * 2);
    seal.stroke();
}
for (let i = 0; i < 16; i++) {
    seal.rotate(Math.PI / 8);
    seal.beginPath();
    seal.moveTo(0, i % 4 === 0 ? -153 : -121);
    seal.lineTo(-10, -102);
    seal.lineTo(0, -88);
    seal.lineTo(10, -102);
    seal.closePath();
    seal.stroke();
    if (i % 2) continue;
    seal.beginPath();
    seal.moveTo(0, -79);
    seal.lineTo(-13, -34);
    seal.lineTo(0, -15);
    seal.lineTo(13, -34);
    seal.closePath();
    seal.stroke();
}
