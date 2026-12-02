// A call ringing now (the fixtures' clock): Sipho calling Thandi from their chat, for the call screens. Voltrix
// Coach opens the incoming call for Thandi wherever she is; Voltrix shows Sipho his own call ringing out.
import { ids } from './base.mjs';
import { fixtureId } from './ids.mjs';

export const name = 'call-ringing';
export const call = fixtureId('ca11', 1);

export const tables = {
  calls: [
    {
      id: call,
      chat_id: ids.linkSipho,
      caller_id: ids.sipho,
      callee_id: ids.thandi,
      video: false,
      status: 'ringing',
      created_at: '2026-11-16T07:00:00.000Z',
    },
  ],
  messages: [
    { id: fixtureId('ca11', 2), chat_id: ids.linkSipho, sender_id: ids.sipho, kind: 'call', call_id: call, created_at: '2026-11-16T07:00:00.000Z' },
  ],
};
