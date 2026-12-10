import { encloseChildren } from "./nesting.js";
import { DEFAULT_WEIGHTS, evaluateOrderingCost, extractFragmentLifelines } from "./cost.js";
import { optimizeLifelineOrder } from "./ordering.js";
import { estimateTextWidth, wrapTextLines } from "../renderer/umlPrimitives.js";

export { DEFAULT_WEIGHTS, evaluateOrderingCost, optimizeLifelineOrder };

export const DEFAULT_LAYOUT_CONFIG = {
  startX: 100,
  lifelineSpacing: 160,
  startY: 160,
  messageSpacing: 60,
  fragmentPaddingX: 40,
  fragmentPaddingTop: 48,
  fragmentPaddingBottom: 24,
  nestedStep: 12,
  nestedTopStep: 30,
  exhaustiveLimit: 7,
  weights: DEFAULT_WEIGHTS,
};

function fragmentHasTopGuard(frag) {
  return Boolean(frag?.guard) || (Array.isArray(frag?.operands) && Boolean(frag.operands[0]?.guard));
}

function estimateHeaderWidth(ll) {
  if (Number.isFinite(ll?.headerWidth) && ll.headerWidth > 0) return ll.headerWidth;
  const displayName = ll?.label || ll?.name || ll?.id || "";
  const nameW = estimateTextWidth(displayName, 13, true) + 28;
  const stereoW =
    ll?.role && ll.role !== "participant" && ll.role !== "actor"
      ? estimateTextWidth(`«${ll.role}»`, 10.5, false) + 24
      : 0;
  return Math.max(96, nameW, stereoW);
}

function estimateMessageLabelExtraHeight(msg, xByLifelineId) {
  const base = (msg?.label && String(msg.label).trim()) || msg?.interaction || "";
  const guard = msg?.guard && String(msg.guard).trim();
  const text = guard
    ? `${guard.startsWith("[") && guard.endsWith("]") ? guard : `[${guard}]`}${base ? ` ${base}` : ""}`
    : base;
  if (!text) return 0;

  const isSelf = msg?.type === "self" || (msg?.sender && msg.sender === msg.receiver);
  let maxChars = 34;
  if (!isSelf) {
    const fromX = xByLifelineId.get(msg?.sender);
    const toX = xByLifelineId.get(msg?.receiver);
    const spanWidth =
      Number.isFinite(fromX) && Number.isFinite(toX) ? Math.max(80, Math.abs(toX - fromX)) : 160;
    maxChars = Math.max(18, Math.min(52, Math.floor(spanWidth / 6.5)));
  }
  const lines = wrapTextLines(text, maxChars);
  return Math.max(0, lines.length - 1) * 16;
}

function normalizeLifelines(rawLifelines = []) {
  return rawLifelines.map((entry) =>
    typeof entry === "string"
      ? { id: entry }
      : {
          id: entry.id,
          ...(entry.label !== undefined ? { label: entry.label } : {}),
          ...(entry.role !== undefined ? { role: entry.role } : {}),
          ...(entry.headerWidth !== undefined ? { headerWidth: entry.headerWidth } : {}),
        }
  );
}


/**
 * Computes initial coordinates for lifelines, messages, and combined fragments
 * from a logical sequence diagram description without mutating the input.
 *
 * @param {object} rawDiagram
 * @param {object} [userConfig]
 * @returns {object} LayoutModel
 */
export function computeInitialLayout(rawDiagram, userConfig = {}) {
  const config = {
    ...DEFAULT_LAYOUT_CONFIG,
    ...userConfig,
    weights: { ...DEFAULT_LAYOUT_CONFIG.weights, ...(userConfig.weights || {}) },
  };

  const normalizedLifelines = normalizeLifelines(rawDiagram?.lifelines || []);
  const lifelineById = new Map(normalizedLifelines.map((l) => [l.id, l]));
  const lifelineIds = normalizedLifelines.map((l) => l.id);

  const rawMessages = Array.isArray(rawDiagram?.messages) ? rawDiagram.messages : [];
  const rawFragments = Array.isArray(rawDiagram?.fragments) ? rawDiagram.fragments : [];

  if (userConfig.startX === undefined && rawMessages.some((m) => m.type === "found" || (!m.sender && m.receiver))) {
    config.startX = Math.max(config.startX, 145);
  }

  // 1. Optimize lifeline ordering
  const { order, cost, method } = optimizeLifelineOrder(lifelineIds, rawMessages, rawFragments, {
    exhaustiveLimit: config.exhaustiveLimit,
    weights: config.weights,
  });

  // 2. Assign X coordinates to lifelines (auto-widening adjacent gaps for long header boxes)
  const xByLifelineId = new Map();
  const lifelines = [];
  let curX = config.startX;
  let prevHeaderW = 0;
  order.forEach((id, idx) => {
    const meta = lifelineById.get(id) || { id };
    const headerW = estimateHeaderWidth(meta);
    if (idx === 0) {
      curX = Math.max(config.startX, Math.ceil(headerW / 2) + 36);
    } else {
      const minGap = Math.ceil((prevHeaderW + headerW) / 2) + 28;
      curX += Math.max(config.lifelineSpacing, minGap);
    }
    prevHeaderW = headerW;
    xByLifelineId.set(id, curX);
    lifelines.push({
      ...meta,
      x: curX,
    });
  });

  // 3. Assign Y coordinates to message occurrences with fragment/operand/multiline clearance
  const msgSetByRawFrag = rawFragments.map((f) => new Set(Array.isArray(f.messageIds) ? f.messageIds : []));
  const extraLabelHByMsgId = new Map(
    rawMessages.map((m) => [m.id, estimateMessageLabelExtraHeight(m, xByLifelineId)])
  );
  const messageById = new Map();
  let curY = config.startY + (rawMessages.length > 0 ? extraLabelHByMsgId.get(rawMessages[0].id) || 0 : 0);
  const messages = rawMessages.map((msg, idx) => {
    if (idx > 0) {
      const prev = rawMessages[idx - 1];
      const prevIsSelf =
        prev.type === "self" || (prev.sender && prev.sender === prev.receiver);
      const currExtraH = extraLabelHByMsgId.get(msg.id) || 0;
      let step = (prevIsSelf ? Math.max(config.messageSpacing, 72) : config.messageSpacing) + currExtraH;

      const enteredFrags = [];
      const exitedFrags = [];
      let entersNextOperand = false;
      let nextOperandHasGuard = false;

      rawFragments.forEach((f, fIdx) => {
        const msgSet = msgSetByRawFrag[fIdx];
        const hasPrev = msgSet.has(prev.id);
        const hasCurr = msgSet.has(msg.id);
        if (hasCurr && !hasPrev) {
          enteredFrags.push({ frag: f, size: msgSet.size });
        } else if (hasPrev && !hasCurr) {
          exitedFrags.push({ frag: f, size: msgSet.size });
        } else if (hasPrev && hasCurr && Array.isArray(f.operands) && f.operands.length > 1) {
          const prevOpIdx = f.operands.findIndex(
            (op) => Array.isArray(op.messageIds) && op.messageIds.includes(prev.id)
          );
          const currOpIdx = f.operands.findIndex(
            (op) => Array.isArray(op.messageIds) && op.messageIds.includes(msg.id)
          );
          if (prevOpIdx >= 0 && currOpIdx > prevOpIdx) {
            entersNextOperand = true;
            if (f.operands[currOpIdx]?.guard) nextOperandHasGuard = true;
          }
        }
      });

      if (enteredFrags.length > 0 || exitedFrags.length > 0) {
        // Compute required top height for newly entered (possibly nested) fragments
        let neededTop = 22 + currExtraH; // plain message label height above arrow
        if (enteredFrags.length > 0) {
          enteredFrags.sort((a, b) => a.size - b.size);
          const innermost = enteredFrags[0].frag;
          neededTop =
            (fragmentHasTopGuard(innermost)
              ? Math.max(config.fragmentPaddingTop, 64)
              : config.fragmentPaddingTop) + currExtraH;
          for (let i = 1; i < enteredFrags.length; i += 1) {
            const outer = enteredFrags[i].frag;
            neededTop += fragmentHasTopGuard(outer)
              ? Math.max(config.nestedTopStep, 44)
              : config.nestedTopStep;
          }
        }

        // Compute required bottom clearance below previous message / exiting fragments
        let neededBottom = prevIsSelf ? 40 : 18;
        if (exitedFrags.length > 0) {
          const frameGap = 16;
          neededBottom =
            config.fragmentPaddingBottom +
            (exitedFrags.length - 1) * config.nestedStep +
            frameGap;
        }

        step = Math.max(step, neededBottom + neededTop);
      }

      if (entersNextOperand) {
        step = Math.max(step, (nextOperandHasGuard ? 84 : 68) + currExtraH);
      }

      curY += step;
    }
    const positioned = {
      id: msg.id,
      interaction: msg.interaction,
      sender: msg.sender ?? "",
      receiver: msg.receiver ?? "",
      y: curY,
      ...(msg.type !== undefined ? { type: msg.type } : {}),
      ...(msg.label !== undefined ? { label: msg.label } : {}),
      ...(msg.guard !== undefined ? { guard: msg.guard } : {}),
      ...(msg.side !== undefined ? { side: msg.side } : {}),
    };
    messageById.set(positioned.id, positioned);
    return positioned;
  });

  // 4. Compute initial bounding boxes for combined fragments

  const boxByFragIndex = rawFragments.map((frag) => {
    const participantIds = extractFragmentLifelines(frag, messageById);
    const xs = [];
    for (const id of participantIds) {
      const x = xByLifelineId.get(id);
      if (x !== undefined) xs.push(x);
    }

    const minX = xs.length > 0 ? Math.min(...xs) : config.startX;
    const maxX = xs.length > 0 ? Math.max(...xs) : minX;

    const memberMsgs = [];
    if (Array.isArray(frag.messageIds)) {
      for (const msgId of frag.messageIds) {
        const msg = messageById.get(msgId);
        if (msg) memberMsgs.push(msg);
      }
    }

    const ys = memberMsgs.map((m) => m.y);
    const minY = ys.length > 0 ? Math.min(...ys) : config.startY;
    const maxY = ys.length > 0 ? Math.max(...ys) : minY;
    const topMsgExtraH = memberMsgs
      .filter((m) => m.y === minY)
      .reduce((acc, m) => Math.max(acc, extraLabelHByMsgId.get(m.id) || 0), 0);

    const hasGuardAtTop = fragmentHasTopGuard(frag);
    const padTop =
      (hasGuardAtTop ? Math.max(config.fragmentPaddingTop, 64) : config.fragmentPaddingTop) +
      topMsgExtraH;

    const x = minX - config.fragmentPaddingX;
    const y = minY - padTop;
    const width = Math.max(maxX - minX, 0) + config.fragmentPaddingX * 2;
    const height = Math.max(maxY - minY, 0) + padTop + config.fragmentPaddingBottom;

    return {
      left: x,
      top: y,
      right: x + width,
      bottom: y + height,
    };
  });

  const fragments = rawFragments.map((frag, idx) => {
    const box = boxByFragIndex[idx];
    const width = box.right - box.left;
    const height = box.bottom - box.top;
    const operands = Array.isArray(frag.operands)
      ? frag.operands.map((op) => ({
          ...(op.guard !== undefined ? { guard: op.guard } : {}),
          ...(Array.isArray(op.messageIds) ? { messageIds: [...op.messageIds] } : {}),
          ...(Number.isFinite(op.dividerY) ? { dividerY: op.dividerY } : {}),
        }))
      : undefined;

    let dividers = Array.isArray(frag.dividers) ? [...frag.dividers] : undefined;
    if (!dividers && operands && operands.length > 1) {
      dividers = [];
      for (let i = 1; i < operands.length; i += 1) {
        if (Number.isFinite(operands[i].dividerY)) {
          dividers.push(operands[i].dividerY);
          continue;
        }
        const prevYs = (operands[i - 1].messageIds || [])
          .map((id) => messageById.get(id)?.y)
          .filter(Number.isFinite);
        const currYs = (operands[i].messageIds || [])
          .map((id) => messageById.get(id)?.y)
          .filter(Number.isFinite);
        if (prevYs.length > 0 && currYs.length > 0) {
          const prevMaxY = Math.max(...prevYs);
          const currMinY = Math.min(...currYs);
          const currTopExtraH = (operands[i].messageIds || [])
            .map((id) => messageById.get(id))
            .filter((m) => m && m.y === currMinY)
            .reduce((acc, m) => Math.max(acc, extraLabelHByMsgId.get(m.id) || 0), 0);
          const nextHasGuard = Boolean(operands[i]?.guard);
          const midY = Math.round((prevMaxY + currMinY) / 2);
          const preferredY = Math.min(midY, currMinY - (nextHasGuard ? 46 : 26) - currTopExtraH);
          dividers.push(Math.max(prevMaxY + 18, preferredY));
        } else {
          dividers.push(Math.round(box.top + 26 + ((height - 28) * i) / operands.length));
        }
      }
    }

    return {
      id: frag.id,
      ...(Object.hasOwn(frag, "parentId") ? { parentId: frag.parentId } : {}),
      type: frag.type,
      origin: frag.origin || "generated",
      x: box.left,
      y: box.top,
      width,
      height,
      messageIds: Array.isArray(frag.messageIds) ? [...frag.messageIds] : [],
      interactions: Array.isArray(frag.interactions) ? [...frag.interactions] : [],
      ...(Array.isArray(frag.lifelineIds) && frag.lifelineIds.length > 0
        ? { lifelineIds: [...frag.lifelineIds] }
        : {}),
      ...(frag.label !== undefined ? { label: frag.label } : {}),
      ...(frag.guard !== undefined ? { guard: frag.guard } : {}),
      ...(frag.headerNote !== undefined ? { headerNote: frag.headerNote } : {}),
      ...(operands ? { operands } : {}),
      ...(dividers ? { dividers } : {}),
    };
  });

  encloseChildren(fragments, config.nestedStep, config.nestedTopStep);

  // Ensure the topmost nested fragment never overlaps lifeline headers (box or actor)
  if (fragments.length > 0) {
    const showFrame = rawDiagram?.showFrame !== false;
    const hasActor = lifelines.some((ll) => ll.role === "actor");
    const minAllowedTop = showFrame ? (hasActor ? 98 : 82) : (hasActor ? 82 : 66);
    const minFragY = Math.min(...fragments.map((f) => f.y));
    if (minFragY < minAllowedTop) {
      const shiftY = Math.ceil(minAllowedTop - minFragY);
      for (const m of messages) m.y += shiftY;
      for (const f of fragments) {
        f.y += shiftY;
        if (Array.isArray(f.dividers)) {
          f.dividers = f.dividers.map((d) => d + shiftY);
        }
      }
    }
  }

  // 6. Optional UML Interaction References (`ref`)
  const rawReferences = Array.isArray(rawDiagram?.references) ? rawDiagram.references : [];
  const lastMsgY = messages.length > 0 ? messages[messages.length - 1].y : config.startY;
  const references = rawReferences.map((ref, idx) => {
    const refLifelines =
      Array.isArray(ref.lifelineIds) && ref.lifelineIds.length > 0
        ? ref.lifelineIds
        : lifelineIds;
    const xs = refLifelines.map((id) => xByLifelineId.get(id)).filter(Number.isFinite);
    const minX = xs.length > 0 ? Math.min(...xs) : config.startX;
    const maxX = xs.length > 0 ? Math.max(...xs) : minX + 160;
    const afterMsg = ref.afterMessageId ? messageById.get(ref.afterMessageId) : null;
    const y = Number.isFinite(ref.y)
      ? ref.y
      : afterMsg
        ? afterMsg.y + 24
        : lastMsgY + 34 + idx * 70;
    return {
      id: ref.id || `ref_${idx + 1}`,
      label: ref.label || ref.target || "InteractionUse",
      x: Number.isFinite(ref.x) ? ref.x : Math.max(20, minX - config.fragmentPaddingX),
      y,
      width: Number.isFinite(ref.width)
        ? ref.width
        : Math.max(160, maxX - minX + config.fragmentPaddingX * 2),
      height: Number.isFinite(ref.height) ? ref.height : 56,
      ...(Array.isArray(ref.lifelineIds) ? { lifelineIds: [...ref.lifelineIds] } : {}),
    };
  });

  // 7. Optional explicit Activations & Notes
  const activations = Array.isArray(rawDiagram?.activations)
    ? rawDiagram.activations.map((a, idx) => ({
        id: a.id || `act_${idx + 1}`,
        lifeline: a.lifeline,
        ...(a.startMessageId !== undefined ? { startMessageId: a.startMessageId } : {}),
        ...(a.endMessageId !== undefined ? { endMessageId: a.endMessageId } : {}),
        ...(Number.isFinite(a.startY) ? { startY: a.startY } : {}),
        ...(Number.isFinite(a.endY) ? { endY: a.endY } : {}),
        level: Number.isFinite(a.level) ? a.level : 0,
      }))
    : [];

  const notes = Array.isArray(rawDiagram?.notes)
    ? rawDiagram.notes.map((n, idx) => {
        const targetX = n.targetLifeline ? xByLifelineId.get(n.targetLifeline) : undefined;
        const afterMsg = n.afterMessageId ? messageById.get(n.afterMessageId) : null;
        return {
          id: n.id || `note_${idx + 1}`,
          text: n.text || "",
          x: Number.isFinite(n.x)
            ? n.x
            : targetX !== undefined
              ? targetX + 18
              : config.startX,
          y: Number.isFinite(n.y)
            ? n.y
            : afterMsg
              ? afterMsg.y + 18
              : lastMsgY + 34 + idx * 60,
          width: Number.isFinite(n.width) ? n.width : 170,
          height: Number.isFinite(n.height) ? n.height : 52,
          ...(n.targetLifeline ? { targetLifeline: n.targetLifeline } : {}),
        };
      })
    : [];

  return {
    diagramId: rawDiagram?.diagramId || "untitled",
    ...(rawDiagram?.title !== undefined ? { title: rawDiagram.title } : {}),
    ...(rawDiagram?.showFrame !== undefined ? { showFrame: rawDiagram.showFrame } : {}),
    lifelines,
    messages,
    fragments,
    ...(references.length > 0 ? { references } : {}),
    ...(activations.length > 0 ? { activations } : {}),
    ...(notes.length > 0 ? { notes } : {}),
    layoutMeta: {
      orderingMethod: method,
      cost,
    },
  };
}
