const reelAudio = (() => {
    let context, rollBuffer, lockBuffer;
    let rolling, impact;

    // Prepare during a user gesture, before the first automatic level-up.
    async function prepare() {
        if (!metaState.soundEnabled) return;
        const Audio = window.AudioContext || window.webkitAudioContext;
        if (!Audio || typeof reelSamples === 'undefined') return;
        try {
            if (!context) {
                context = new Audio();
                const decode = data => context.decodeAudioData(
                    Uint8Array.from(atob(data), c => c.charCodeAt(0)).buffer
                );
                const ready = context.resume();
                [rollBuffer, lockBuffer] = await Promise.all([
                    decode(reelSamples.roll), decode(reelSamples.lock), ready
                ]);
            } else if (context.state !== 'running') {
                await context.resume();
            }
        } catch {
            // A blocked audio device must never block a skill choice.
        }
    }

    function play(buffer, rate, loop = false) {
        if (!buffer || !metaState.soundEnabled || document.hidden || context.state !== 'running') return;
        const source = context.createBufferSource();
        const volume = context.createGain();
        source.buffer = buffer;
        source.loop = loop;
        source.playbackRate.value = rate;
        source.connect(volume).connect(context.destination);
        source.start();
        if (loop) source.stop(context.currentTime + 1.3);
        return {
            slow() {
                source.playbackRate.setTargetAtTime(source.playbackRate.value * 0.82, context.currentTime, 0.05);
                volume.gain.setTargetAtTime(volume.gain.value * 0.65, context.currentTime, 0.03);
            },
            stop() {
                volume.gain.setTargetAtTime(0, context.currentTime, 0.002);
                source.stop(context.currentTime + 0.012);
            }
        };
    }

    function silence() {
        rolling?.stop();
        impact?.stop();
        rolling = impact = null;
    }

    function spin() {
        silence();
        rolling = play(rollBuffer, 1.45, true);
    }

    function land(last) {
        if (last) silence();
        else rolling?.slow();
        impact = play(lockBuffer, last ? 1.12 : 1);
    }

    return { prepare, spin, land, silence };
})();
