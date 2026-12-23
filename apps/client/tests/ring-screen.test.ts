/// <reference types="node" />
// ring() in lib/chat-live.tsx by its cases, in Voltrix (PLAN K5; TRAINS.md, Train 1 Follow-ups and Decisions for Train
// 3): one call has one screen. The client's copy did the same as Voltrix Coach's before C2's fix: a call screen opened
// by its address (a notification tapped, Join video call, the harness's call route) tells lib/calls it is the current
// call only once it starts, so a ring that came first could open a second screen for the same call. ring() now reads
// the call on screen from the route too (ringStep in lib/chat-role.ts, pure, the same as Voltrix Coach's), and this
// test holds every case of its decision.
import assert from 'node:assert/strict';
import { test } from 'node:test';

import { CHAT_ROLE, ringStep, type RingState } from '@/lib/chat-role';

const CALL = 'ca110000-0000-4000-8000-000000000001';
const OTHER = 'ca110000-0000-4000-8000-000000000002';
// Unlocked, nothing rang, nothing on screen.
const free: RingState = { locked: false, rang: false, waiting: false, anyWaiting: false, current: null, onScreen: null };

test('a call that rings opens its screen, once', () => {
  assert.equal(ringStep(CALL, free), 'open');
  assert.equal(ringStep(CALL, { ...free, rang: true }), 'nothing');
});

test('a call whose screen is open already is recognised by its id and never opened again', () => {
  // Opened by its address: the route names it before the screen has said it is the current call.
  assert.equal(ringStep(CALL, { ...free, onScreen: CALL }), 'onScreen');
  // Started: lib/calls knows it.
  assert.equal(ringStep(CALL, { ...free, current: CALL }), 'onScreen');
  assert.equal(ringStep(CALL, { ...free, current: CALL, onScreen: CALL }), 'onScreen');
  // Found open once: later rings for it do nothing.
  assert.equal(ringStep(CALL, { ...free, rang: true, onScreen: CALL }), 'nothing');
});

test("another call has started: this one waits for the phone to be free", () => {
  assert.equal(ringStep(CALL, { ...free, current: OTHER }), 'defer');
  assert.equal(ringStep(CALL, { ...free, current: OTHER, onScreen: OTHER }), 'defer');
});

test("another call's screen only in the route does not hold a call back", () => {
  // Opened by its address and not started: nothing would say the phone is free, so the call opens now.
  assert.equal(ringStep(CALL, { ...free, onScreen: OTHER }), 'open');
  // onFree: the other call ended (current is null) while its screen still closes. The deferred call opens.
  assert.notEqual(ringStep(CALL, { ...free, current: null, onScreen: OTHER }), 'defer');
  assert.equal(ringStep(CALL, { ...free, current: null, onScreen: OTHER }), 'open');
});

test('behind the Face ID or fingerprint lock only the ringtone plays, once', () => {
  const locked = { ...free, locked: true };
  assert.equal(ringStep(CALL, locked), 'tone');
  // A second call while the first rings: it waits too, the tone already plays.
  assert.equal(ringStep(CALL, { ...locked, anyWaiting: true }), 'wait');
  // The same call again, a call on screen, or one that rang already: nothing.
  assert.equal(ringStep(CALL, { ...locked, waiting: true, anyWaiting: true }), 'nothing');
  assert.equal(ringStep(CALL, { ...locked, current: OTHER }), 'nothing');
  assert.equal(ringStep(CALL, { ...locked, current: CALL }), 'nothing');
  assert.equal(ringStep(CALL, { ...locked, onScreen: CALL }), 'nothing');
  assert.equal(ringStep(CALL, { ...locked, rang: true }), 'nothing');
});

test("Voltrix shows the client's side of a chat", () => {
  assert.equal(CHAT_ROLE, 'client');
});
