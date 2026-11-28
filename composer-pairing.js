const PAIRS = new Map([
    ['"', '"'], ['“', '”'], ['„', '“'], ['«', '»'], ['*', '*'], ['`', '`'],
    ['[', ']'], ['(', ')'], ['{', '}'], ['<', '>'],
]);
const MAX_PAIRS = 64;

function escaped(value, start) {
    let slashes = 0;
    while (start > 0 && value[--start] === '\\') slashes++;
    return slashes % 2 === 1;
}

function pairedEdit(value, start, end, data, inputType, pairs) {
    const pair = pairs.findLast(item => item.to === end);
    const enclosed = pair && pair.from + pair.open.length === start;
    const empty = start === end;
    if (inputType === 'deleteContentBackward') {
        if (!empty || !enclosed || pair.open.length !== pair.close.length) return null;
        const open = pair.open.slice(1);
        const close = pair.close.slice(1);
        return {
            from: pair.from, to: pair.to + pair.close.length, text: open + close,
            start: pair.from + open.length, end: pair.from + open.length,
            pair: open ? { from: pair.from, to: pair.from + open.length, open, close } : null,
        };
    }
    if (inputType !== 'insertText' || data?.length !== 1) return null;
    if (escaped(value, start)) return null;
    if (enclosed && (data === '*' || data === '`') && pair.open === data.repeat(pair.open.length)
        && pair.open === pair.close && pair.open.length < 3) {
        const open = pair.open + data;
        const close = pair.close + data;
        return {
            from: pair.from, to: pair.to + pair.close.length,
            text: open + value.slice(start, end) + close, start: start + 1, end: end + 1,
            pair: { from: pair.from, to: end + 1, open, close },
        };
    }
    if (empty && pair && (data === pair.close[0] || (data === '"' && /[”“]/.test(pair.close)))) {
        return { from: start, to: start, text: '', start: start + 1, end: start + 1, skip: pair };
    }
    const close = PAIRS.get(data);
    if (!close) return null;
    if (empty && (/[\p{L}\p{N}\p{M}_]$/u.test(value.slice(Math.max(0, start - 2), start))
        || (value[end] && !/[\s.,!?;:)\]}>"”’»“*`]/u.test(value[end])))) return null;
    return {
        from: start, to: end, text: data + value.slice(start, end) + close,
        start: start + 1, end: end + 1,
        pair: { from: start, to: end + 1, open: data, close },
    };
}

export function mountComposerPairing() {
    const controller = new AbortController();
    const options = { capture: true, signal: controller.signal };
    const ctx = SillyTavern.getContext();
    const events = ctx.eventTypes || ctx.event_types || {};
    const resets = [events.CHAT_CHANGED, events.MESSAGE_SENT].filter(Boolean);
    let editor = null;
    let knownValue = null;
    let pending = null;
    let pairs = [];
    let writing = false;
    let inputSeen = false;

    function reset() {
        editor = knownValue = pending = null;
        pairs = [];
    }

    function remap(from, to, length, value) {
        const delta = length - (to - from);
        pairs = pairs.filter(pair => {
            if (to <= pair.from) {
                pair.from += delta;
                pair.to += delta;
            } else if (from < pair.to + pair.close.length) {
                if (from < pair.from + pair.open.length || to > pair.to) return false;
                pair.to += delta;
            }
            return value.slice(pair.from, pair.from + pair.open.length) === pair.open
                && value.slice(pair.to, pair.to + pair.close.length) === pair.close;
        });
    }

    function remember(edit, value) {
        if (edit.skip) {
            edit.skip.to++;
            edit.skip.close = edit.skip.close.slice(1);
            pairs = pairs.filter(pair => pair.close);
        } else {
            remap(edit.from, edit.to, edit.text.length, value);
            if (edit.pair) pairs = [...pairs.slice(1 - MAX_PAIRS), edit.pair];
        }
        knownValue = value;
    }

    function apply(edit, before, inputEvent = null) {
        const textarea = editor;
        const expected = before.value.slice(0, edit.from) + edit.text + before.value.slice(edit.to);
        writing = true;
        inputSeen = false;
        try {
            if (inputEvent) {
                const delta = textarea.value.length - before.value.length;
                textarea.setRangeText(edit.text, edit.from, edit.to + delta, 'end');
            } else if (!edit.skip) {
                textarea.setSelectionRange(edit.from, edit.to);
                // Like ST's Markdown shortcuts, use the native edit command to retain undo history.
                try { document.execCommand('insertText', false, edit.text); } catch {}
                if (textarea.value === before.value) {
                    textarea.setRangeText(edit.text, edit.from, edit.to, 'end');
                    inputSeen = false;
                }
            }
            if (textarea.value !== expected) {
                reset();
                return;
            }
            textarea.setSelectionRange(edit.start, edit.end, before.direction);
            remember(edit, expected);
            if (inputEvent && edit.skip) inputEvent.stopImmediatePropagation();
            if (!inputEvent && !edit.skip && !inputSeen) textarea.dispatchEvent(new Event('input', { bubbles: true }));
        } finally {
            writing = false;
        }
    }

    function onBeforeInput(event) {
        if (writing || !event.isTrusted || event.target?.id !== 'send_textarea') return;
        const textarea = event.target;
        pending = null;
        if (event.defaultPrevented || textarea.disabled || textarea.readOnly) return;
        if (editor !== textarea || (knownValue !== null && knownValue !== textarea.value)) reset();
        editor = textarea;
        if (!pairs.length && !PAIRS.has(event.data) && !(event.inputType === 'insertText' && event.data == null)) return;
        const before = {
            value: textarea.value, start: textarea.selectionStart, end: textarea.selectionEnd,
            direction: textarea.selectionDirection, type: event.inputType, data: event.data, event,
        };
        const edit = event.isComposing ? null
            : pairedEdit(before.value, before.start, before.end, event.data, event.inputType, pairs);
        if (edit && event.cancelable) {
            event.preventDefault();
            apply(edit, before);
        } else {
            pending = { before, edit };
        }
    }

    function onInput(event) {
        if (event.target?.id !== 'send_textarea') return;
        if (writing) { inputSeen = true; return; }
        const saved = pending;
        pending = null;
        if (!saved || editor !== event.target || !event.isTrusted || saved.before.event.defaultPrevented) {
            reset();
            return;
        }
        const { before, edit } = saved;
        const value = editor.value;
        if (!event.isComposing && !before.event.isComposing && event.inputType === before.type) {
            const from = before.type === 'deleteContentBackward' ? before.start - 1 : before.start;
            const length = value.length - before.value.length + before.end - from;
            const inserted = value.slice(from, from + length);
            let actualEdit = null;
            if (before.type === 'insertText' && length === 1) {
                actualEdit = inserted === before.data ? edit
                    : pairedEdit(before.value, before.start, before.end, inserted, before.type, pairs);
            } else if (before.type === 'deleteContentBackward' && length === 0) {
                actualEdit = edit;
            }
            if (actualEdit && value === before.value.slice(0, from) + inserted + before.value.slice(before.end)) {
                apply(actualEdit, before, event);
                return;
            }
        }
        // Native replacements/composition end at the new caret; validate only our bounded markers.
        const head = editor.selectionEnd;
        const to = head - (value.length - before.value.length);
        if (to < 0 || to > before.value.length) {
            reset();
            return;
        }
        const from = Math.min(before.start, head, to);
        remap(from, to, head - from, value);
        knownValue = value;
    }

    document.addEventListener('beforeinput', onBeforeInput, options);
    window.addEventListener('input', onInput, options);
    for (const event of resets) ctx.eventSource?.on(event, reset);
    return () => {
        controller.abort();
        for (const event of resets) ctx.eventSource?.removeListener(event, reset);
        reset();
    };
}
