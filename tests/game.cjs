// Run with Node and Playwright (Chromium) installed: node tests/game.cjs
const { chromium } = require('playwright');
const assert = require('node:assert/strict');
const { pathToFileURL } = require('node:url');
const { resolve } = require('node:path');

async function run(browser) {
    const page = await browser.newPage({
        viewport: { width: 390, height: 844 },
        hasTouch: true,
        isMobile: true,
        deviceScaleFactor: 2
    });
    const errors = [];
    page.on('pageerror', error => errors.push(error.message));
    page.setDefaultTimeout(5000);
    const screen = name => page.waitForSelector('[data-screen="' + name + '"]');
    const tap = selector => page.tap(selector);
    const press = key => page.keyboard.press(key);
    // Observe real decoded sources without replacing browser audio playback.
    await page.addInitScript(() => {
        window.cues = [];
        const start = AudioBufferSourceNode.prototype.start;
        AudioBufferSourceNode.prototype.start = function (...args) {
            start.apply(this, args);
            const cue = { type: this.loop ? 'roll' : 'lock', ended: false };
            this.addEventListener('ended', () => { cue.ended = true; });
            window.cues.push(cue);
        };
    });
    const cues = () => page.evaluate(() => window.cues.map(cue => cue.type));
    await page.goto(pathToFileURL(resolve(__dirname, '..', 'index.html')).href);

    await tap('.tools .sound-toggle');
    await page.reload();
    assert.equal(await page.getAttribute('.tools .sound-toggle', 'aria-pressed'), 'false');
    await tap('#records');
    assert.match(await page.innerText('#meta-panel'), /무기\s*0 \/ 9/);
    await tap('#close-panel');
    await tap('#secret');
    await page.fill('#secret-input', 'nightfall');
    await press('Enter');
    assert.match(await page.innerText('#secret-message'), /스톰/);
    await press('Enter');
    assert.match(await page.innerText('#secret-message'), /이미/);
    await screen('title');
    await page.reload();
    await tap('#character-select');
    await page.getByText('스톰 볼트').tap();
    await tap('#stage-select');
    await page.getByText('저주 도서관').tap();
    await tap('#start-btn');
    await page.waitForFunction(() => gameTime > 0.15);
    assert.equal(await page.evaluate(() => weapons.lightning.level), 1);
    assert.equal(await page.evaluate(() => selectedStageId), 'library');

    await tap('#pause-btn');
    assert.equal(await page.getAttribute('#pause-modal .sound-toggle', 'aria-pressed'), 'false');
    await tap('#pause-modal .sound-toggle');
    assert.equal(await page.getAttribute('.tools .sound-toggle', 'aria-pressed'), 'true');
    const frozen = await page.evaluate(() => gameTime);
    await page.waitForTimeout(550);
    assert.equal(await page.evaluate(() => gameTime), frozen);
    await tap('#resume-btn');
    await page.waitForFunction(() => gameTime > 0.55);
    // The touching enemy must not hit on the frame that opens the first choice.
    await page.evaluate(() => {
        enemies.length = 0;
        enemies.push(pullEnemy({ x: 0, y: 0, hp: 9000, maxHp: 9000, speed: 0, size: 15 }));
        gems.push({ x: 0, y: 0, value: 65, size: 6 });
    });
    await screen('choice');
    const choiceTime = await page.evaluate(() => gameTime);
    assert.equal(await page.evaluate(() => player.hp), 95);
    await press('Escape');
    await screen('choice');
    for (const level of [2, 3, 4]) {
        assert.equal(await page.innerText('#level-up-title'), '레벨 업 · Lv.' + level);
        assert.equal(await page.innerText('#level'), String(level));
        const reels = page.locator('.reel');
        const picks = await reels.locator('strong').allTextContents();
        assert.equal(new Set(picks).size, 3);
        if (level === 2) {
            assert.equal(await page.locator('.reel:disabled').count(), 3);
            assert.equal(await page.locator('.reel-strip .sprite').count() > 3, true);
            await page.waitForSelector('.reel.landed');
            await page.waitForSelector('.reel:enabled');
            assert.equal(await page.locator('.reel.landed').count(), 3);
            assert.deepEqual(await cues(), ['roll', 'lock', 'lock', 'lock']);
        } else if (level === 3) {
            await tap('#stop-reels');
        } else {
            await press('Space');
        }
        assert.equal(await page.locator('.reel:enabled').count(), 3);
        assert.equal(await page.locator('.reel-strip .sprite').count(), 3);
        assert.deepEqual(await reels.locator('strong').allTextContents(), picks);
        assert.equal(await page.evaluate(() => gameTime), choiceTime);
        assert.equal(await page.evaluate(() => player.hp), 95);
        if (level > 2) assert.deepEqual(await cues(), ['roll', 'lock']);
        await page.waitForFunction(() => window.cues[0].ended);
        await page.evaluate(() => { window.cues.length = 0; });
        await press('1');
        assert.equal(await page.evaluate(name => {
            const skill = skillDB.find(s => s.name === name);
            return !!(weapons[skill.id]?.level ?? skill.level);
        }, picks[0]), true);
    }
    assert.equal(await page.innerText('#level-up-title'), '아르카나 선택 · Lv.5');
    await press('2');
    await screen('choice');
    assert.deepEqual(await cues(), ['roll', 'lock']);
    assert.equal(await page.evaluate(() => selectedArcanas.length), 0);
    assert.equal(await page.evaluate(() => gameTime), choiceTime);
    await page.locator('#skills-container button').filter({ hasText: '강철 의지' }).tap();
    await screen('playing');
    assert.equal(await page.evaluate(() => player.hp), 120);
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await page.evaluate(() => {
        enemies.length = 0;
        gems.push({ x: player.x, y: player.y, value: player.nextXp, size: 6 });
    });
    await screen('choice');
    assert.equal(await page.locator('.reel:enabled').count(), 3);
    assert.equal(await page.isVisible('#stop-reels'), false);
    assert.deepEqual(await cues(), ['roll', 'lock', 'lock']);
    await page.locator('.reel').last().tap();
    await screen('playing');
    await page.emulateMedia({ reducedMotion: 'no-preference' });
    await page.evaluate(() => {
        enemies.length = 0;
        weapons.wand.level = 5;
        skillDB.find(s => s.id === 'cdr').level = 3;
        items.push({ type: 'levelup', x: player.x, y: player.y });
    });
    await screen('choice');
    assert.match(await page.innerText('#level-up-title'), /진화/);
    assert.deepEqual(await cues(), ['roll', 'lock', 'lock']);
    assert.equal(await page.locator('.reel').count(), 0);
    await tap('#skills-container button');
    await screen('playing');
    assert.equal(await page.evaluate(() => weapons.wand.evolved), true);
    await press('Escape');
    await tap('#pause-modal .sound-toggle');
    await tap('#resume-btn');
    await page.evaluate(() => gainXp(player.nextXp));
    await screen('choice');
    await press('Space');
    assert.deepEqual(await cues(), ['roll', 'lock', 'lock']);
    await press('1');
    await press('Escape');
    console.log('PASS slot audio, fast stop, reduced motion, mute preference');
    await tap('#quit-btn');
    await tap('#back-title-btn');
    console.log('PASS save, secret, pause, queued levels, arcana, evolution');

    for (const mode of ['Normal', 'Hyper', 'Adventure', 'Endless']) {
        await tap('#mode-select');
        await page.locator('#options button').filter({ hasText: mode }).tap();
        await tap('#start-btn');
        await screen('playing');
        // Jump to just before each deadline, leaving the live frame loop in charge.
        await page.evaluate(() => {
            gameTime = 29.999;
            nextSpawnAt = 31;
            nextRandomEventAt = 300;
            swarmsTriggered = [20, 45, 75];
        });
        await page.waitForFunction(() => bossSpawned.mid);
        await page.evaluate(() => {
            gameTime = gameMode.key === 'adventure' ? 159.999 : 59.999;
            enemies.length = 0;
            nextSpawnAt = gameTime + 5;
        });
        await page.waitForFunction(() => bossSpawned.final);
        await page.evaluate(() => { enemies.find(e => e.enemyType === 'boss_final').hp = 0; });
        if (mode === 'Adventure' || mode === 'Endless') {
            await page.waitForFunction(() => score > 0);
            await screen('playing');
            if (mode === 'Adventure') await page.evaluate(() => { gameTime = 179.999; });
            else {
                await tap('#pause-btn');
                await tap('#quit-btn');
            }
        }
        await screen('result');
        assert.equal(await page.innerText('#end-title'), mode === 'Endless' ? '원정 종료' : 'STAGE CLEAR!');
        assert.equal(await page.innerText('#result-kills'), '1');
        if (mode === 'Adventure') assert.match(await page.innerText('#end-subtitle'), /3분/);
        if (mode === 'Hyper') await press('r');
        else await tap('#restart-btn');
        await screen('playing');
        await page.waitForFunction(() => gameTime >= 0.75);
        assert.deepEqual(await page.evaluate(() => [gameMode.label, score, player.level, bossSpawned.final, enemies.length]),
            [mode, 0, 1, false, 1]);

        const oldGold = await page.evaluate(() => metaState.gold);
        await page.evaluate(() => {
            score = 10;
            player.hp = 0.01;
            for (let i = 0; i < 8; i++) {
                enemies.push(pullEnemy({ x: player.x, y: player.y, size: 30, speed: 0, hp: 2000, maxHp: 2000 }));
            }
        });
        await screen('result');
        assert.equal(await page.evaluate(() => metaState.gold), oldGold + 18);
        await tap('#back-title-btn');
        console.log('PASS ' + mode + ' end, restart, simultaneous death, title');
    }
    await tap('#start-btn');
    const stick = await page.locator('#joystick-base').boundingBox();
    const touch = await page.context().newCDPSession(page);
    await touch.send('Input.dispatchTouchEvent', {
        type: 'touchStart',
        touchPoints: [{ x: stick.x + stick.width * 0.9, y: stick.y + stick.height / 2 }]
    });
    await page.waitForFunction(() => player.x > 40);
    await touch.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
    await page.waitForFunction(() => !joystick.active);
    for (const [width, height] of [[844, 390], [320, 568], [1366, 768]]) {
        await page.setViewportSize({ width, height });
        await page.waitForFunction(() => Math.abs(viewWidth / viewHeight - innerWidth / innerHeight) < 0.001);
        const bars = await page.locator('.vitals').boundingBox();
        const timer = await page.locator('.clock').boundingBox();
        assert.ok(timer.x >= bars.x + bars.width);
    }
    assert.deepEqual(errors, []);
    console.log('PASS joystick and rotation');
}

(async () => {
    const browser = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH });
    try {
        await run(browser);
    } finally {
        await browser.close();
    }
})().catch(error => {
    console.error(error);
    process.exitCode = 1;
});
