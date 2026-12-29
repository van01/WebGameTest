const modeGoals = {
    normal: '60초에 등장하는 최종 보스 처치',
    hyper: '더 강하고 빠른 적을 상대하며 60초 이후 최종 보스 처치 · 경험치 30% 추가',
    endless: '최종 보스 처치 후에도 계속 생존',
    adventure: '3분간 생존 · 2분 40초에 최종 보스 출현'
};
const enemyNames = { skull: '해골', bat: '박쥐', demon: '악마', boss_mid: '중간 보스', boss_final: '최종 보스' };
const panel = document.getElementById('panel');
const optionsEl = document.getElementById('options');
const secretForm = document.getElementById('secret-form');
const secretMessage = document.getElementById('secret-message');

function label(tag, content) {
    const el = document.createElement(tag);
    el.textContent = content;
    return el;
}

function refreshTitleSelectors() {
    document.getElementById('hero-icon').replaceChildren(pixelIcon(selectedCharacterId));
    characterSelectEl.querySelector('strong').textContent = getCharacterById(selectedCharacterId).name;
    stageSelectEl.querySelector('strong').textContent = getStageById(selectedStageId).name;
    modeSelectEl.querySelector('strong').textContent = GAME_MODES[modeSelectEl.value].label;
    document.getElementById('gold').textContent = metaState.gold.toLocaleString();
}

function openPanel(title, section = optionsEl) {
    document.getElementById('panel-title').textContent = title;
    for (const el of [optionsEl, secretForm, metaPanelEl, document.getElementById('guide')]) {
        el.hidden = el !== section;
    }
    panel.showModal();
    panel.scrollTop = 0;
    if (section === secretForm) secretInputEl.focus();
    if (section === optionsEl) section.querySelector('[aria-pressed=true]').focus();
}

function chooseSetting(title, choices, current, select) {
    optionsEl.replaceChildren();
    for (const choice of choices) {
        const button = document.createElement('button');
        button.className = 'option';
        button.disabled = !!choice.lock;
        button.setAttribute('aria-pressed', String(choice.id === current));
        const name = label('span', choice.name);
        name.append(label('small', choice.lock || choice.desc));
        if (choice.icon) button.append(pixelIcon(choice.icon));
        button.append(name);
        if (choice.lock || choice.id === current) button.append(label('em', choice.lock ? '잠김' : '선택됨'));
        button.onclick = () => {
            select(choice.id);
            refreshTitleSelectors();
            panel.close();
        };
        optionsEl.append(button);
    }
    openPanel(title);
}

function skillName(id) {
    return skillDB.find(s => s.id === id).name;
}

function characterChoices() {
    return CHARACTER_DB.map(ch => {
        const condition = ch.unlock;
        const lock = isCharacterUnlocked(ch.id) ? '' : condition.type === 'kills'
            ? '누적 ' + condition.value + '마리 처치'
            : formatTime(condition.value) + ' 생존';
        return {
            ...ch, lock, icon: ch.id,
            desc: skillName(ch.startWeapon) + ' · 체력 ' + ch.baseHp + ' · 이동 속도 ' + ch.speed
        };
    });
}

function addRow(parent, title, value, detail = '') {
    const row = label('div', title);
    row.className = 'row';
    row.append(label('b', value));
    if (detail) row.append(label('small', detail));
    parent.append(row);
}

function showRecords() {
    metaPanelEl.replaceChildren();
    const {totalKills, bestTime, unlockedCharacters, unlockedStages, unlockedArcanas, collection, bestiary} = metaState;
    addRow(metaPanelEl, '총 처치', totalKills.toLocaleString());
    addRow(metaPanelEl, '최고 생존', formatTime(bestTime));
    addRow(metaPanelEl, '캐릭터', unlockedCharacters.length + ' / ' + CHARACTER_DB.length);
    addRow(metaPanelEl, '스테이지', unlockedStages.length + ' / ' + STAGE_DB.length);
    addRow(metaPanelEl, '아르카나', unlockedArcanas.length + ' / ' + ARCANA_DB.length,
        ARCANA_DB.filter(a => unlockedArcanas.includes(a.id)).map(a => a.name.split('. ')[1]).join(', '));
    for (const [type, title] of [['weapons','무기'], ['passives','장신구']]) {
        const skills = skillDB.filter(s => s.id !== 'heal' && (s.level === undefined) === (type === 'weapons'));
        const owned = skills.filter(s => collection[type][s.id]);
        addRow(metaPanelEl, title, owned.length + ' / ' + skills.length, owned.map(s => s.name).join(', '));
    }
    for (const evo of EVOLUTION_DB) {
        addRow(metaPanelEl, evo.name, collection.evolutions[evo.id] ? '획득' : '미획득', recipe(evo));
    }
    for (const [id, name] of Object.entries(enemyNames)) addRow(metaPanelEl, name, (bestiary[id] || 0) + '마리');
    openPanel('원정 기록', metaPanelEl);
}

function recipe(evo) {
    return skillName(evo.base) + ' Lv.5 + ' + skillName(evo.needPassive) + ' Lv.3 + 상자';
}

function showEquipment() {
    const equipment = document.getElementById('equipment');
    equipment.replaceChildren();
    document.getElementById('mission').textContent = gameMode.label + ' · ' + modeGoals[gameMode.key];
    for (const skill of skillDB) {
        const weapon = weapons[skill.id];
        const level = weapon ? weapon.level : skill.level;
        if (!level) continue;
        const evo = EVOLUTION_DB.find(e => e.base === skill.id);
        const evolved = weapon && weapon.evolved;
        const detail = evo && !evolved ? evo.name + ' · ' + recipe(evo) : '';
        addRow(equipment, evolved ? evo.name : skill.name, 'Lv.' + level, detail);
    }
    for (const arc of ARCANA_DB) {
        if (hasArcana(arc.id)) addRow(equipment, arc.name, '', arc.desc);
    }
}

function initMenu() {
    for (const slot of document.querySelectorAll('[data-sprite]')) slot.append(pixelIcon(slot.dataset.sprite));
    const embers = document.querySelector('.embers');
    for (let i = 0; i < 26; i++) {
        const ember = document.createElement('i');
        ember.style.left = (i * 37 % 100) + '%';
        ember.style.animationDuration = (6 + i % 7) + 's';
        ember.style.animationDelay = -(i * 1.73) + 's';
        embers.append(ember);
    }
    characterSelectEl.onclick = () => chooseSetting('캐릭터 선택', characterChoices(), selectedCharacterId,
        id => selectedCharacterId = id);
    stageSelectEl.onclick = () => chooseSetting('스테이지 선택', STAGE_DB.map(stage => ({
        ...stage, icon: 'castle', lock: isStageUnlocked(stage.id) ? '' : '누적 450마리 처치'
    })), selectedStageId, id => selectedStageId = id);
    modeSelectEl.onclick = () => chooseSetting('모드 선택', Object.values(GAME_MODES).map(mode => ({
        id: mode.key, name: mode.label, desc: modeGoals[mode.key]
    })), modeSelectEl.value, id => modeSelectEl.value = id);
    document.getElementById('close-panel').onclick = () => panel.close();
    document.getElementById('records').onclick = showRecords;
    document.getElementById('help-btn').onclick = () => openPanel('조작법', document.getElementById('guide'));
    document.getElementById('secret').onclick = () => {
        secretForm.reset();
        secretMessage.textContent = '';
        openPanel('비밀 코드', secretForm);
    };
    secretForm.onsubmit = event => {
        event.preventDefault();
        secretMessage.textContent = applySecretCode(secretInputEl.value);
        secretInputEl.select();
    };
    panel.addEventListener('click', event => {
        if (event.target !== panel) return;
        const rect = panel.getBoundingClientRect();
        if (event.clientX < rect.left || event.clientX > rect.right || event.clientY < rect.top || event.clientY > rect.bottom) panel.close();
    });
}
