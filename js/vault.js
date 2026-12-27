/* Peter Consulting - coffre chiffre et synchronisation Supabase */
(function (global) {
  'use strict';
  var SB_URL = 'https://wggaryyvomuixposguzj.supabase.co';
  var SB_KEY = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6IndnZ2FyeXl2b211aXhwb3NndXpqIiwicm9sZSI6ImFub24iLCJpYXQiOjE3OTczOTQ3NTYsImV4cCI6MjExMjk3MDc1Nn0.vQvtzFHWmIRKaJ8Eq2uLHDGm3fgiViGq9dum4dUSfb4';
  var ROW_ID = 3, ITERATIONS = 210000;
  var AAD_WRAP = 'peter-consulting:cle:v1', AAD_DATA = 'peter-consulting:donnees:v1';
  var APP = 'peter-consulting';

  function subtle() { if (!global.crypto || !global.crypto.subtle) throw new Error('Cryptographie indisponible sur ce navigateur.'); return global.crypto.subtle; }
  function randomBytes(n) { var b = new Uint8Array(n); global.crypto.getRandomValues(b); return b; }
  function bytesToB64(bytes) { var s = '', chunk = 0x8000; for (var i = 0; i < bytes.length; i += chunk) s += String.fromCharCode.apply(null, bytes.subarray(i, Math.min(i + chunk, bytes.length))); return global.btoa(s); }
  function b64ToBytes(str) { var bin = global.atob(str), out = new Uint8Array(bin.length); for (var i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i); return out; }
  function bufToB64(buf) { return bytesToB64(new Uint8Array(buf)); }
  function enc(text) { return new TextEncoder().encode(text); }
  function dec(buf) { return new TextDecoder().decode(buf); }

  function deriveWrappingKey(code, salt, iterations) {
    return subtle().importKey('raw', enc(code), 'PBKDF2', false, ['deriveKey']).then(function (base) {
      return subtle().deriveKey({ name: 'PBKDF2', salt: salt, iterations: iterations || ITERATIONS, hash: 'SHA-256' }, base, { name: 'AES-GCM', length: 256 }, false, ['encrypt', 'decrypt']);
    });
  }
  function importDataKey(raw) { return subtle().importKey('raw', raw, { name: 'AES-GCM' }, false, ['encrypt', 'decrypt']); }
  function encryptBytes(key, bytes, aad) {
    var iv = randomBytes(12);
    return subtle().encrypt({ name: 'AES-GCM', iv: iv, additionalData: enc(aad) }, key, bytes).then(function (ct) { return { iv: bytesToB64(iv), data: bufToB64(ct) }; });
  }
  function decryptBytes(key, box, aad) {
    var iv = b64ToBytes(box.iv), ct = b64ToBytes(box.data || box.wrapped);
    return subtle().decrypt({ name: 'AES-GCM', iv: iv, additionalData: enc(aad) }, key, ct).then(function (plain) { return new Uint8Array(plain); });
  }

  function createVault(state, codes, now) {
    if (!codes || !codes.gestionnaire || !codes.proprietaire) throw new Error('Deux codes sont necessaires.');
    var rawD = randomBytes(32);
    return importDataKey(rawD).then(function (dataKey) {
      var keys = {};
      var roles = ['gestionnaire', 'proprietaire'];
      return roles.reduce(function (p, role) {
        return p.then(function () {
          var salt = randomBytes(16);
          return deriveWrappingKey(codes[role], salt, ITERATIONS).then(function (wrapKey) {
            return encryptBytes(wrapKey, rawD, AAD_WRAP + ':' + role).then(function (wrapped) { keys[role] = { salt: bytesToB64(salt), iv: wrapped.iv, wrapped: wrapped.data }; });
          });
        });
      }, Promise.resolve()).then(function () {
        return encryptBytes(dataKey, enc(JSON.stringify(state)), AAD_DATA).then(function (payload) {
          var stamp = (now || new Date()).toISOString();
          var vault = { v: 1, app: APP, rev: 1, createdAt: stamp, updatedAt: stamp, kdf: { name: 'PBKDF2', hash: 'SHA-256', iterations: ITERATIONS }, keys: keys, payload: payload };
          return { vault: vault, dataKeyB64: bytesToB64(rawD) };
        });
      });
    });
  }

  function unlockVault(vault, code, role) {
    if (!vault || vault.v !== 1 || vault.app !== APP || !vault.keys || !vault.keys[role]) return Promise.reject(new Error('Code incorrect.'));
    var k = vault.keys[role];
    return deriveWrappingKey(String(code || ''), b64ToBytes(k.salt), (vault.kdf && vault.kdf.iterations) || ITERATIONS)
      .then(function (wrapKey) { return decryptBytes(wrapKey, { iv: k.iv, data: k.wrapped }, AAD_WRAP + ':' + role); })
      .then(function (rawD) { return importDataKey(rawD).then(function (dataKey) { return decryptBytes(dataKey, vault.payload, AAD_DATA).then(function (plain) { return { state: JSON.parse(dec(plain)), dataKeyB64: bytesToB64(rawD) }; }); }); })
      .catch(function () { throw new Error('Code incorrect.'); });
  }

  function unlockWithDataKey(vault, dataKeyB64) {
    if (!vault || vault.v !== 1 || vault.app !== APP || !dataKeyB64) return Promise.reject(new Error('Session absente.'));
    return importDataKey(b64ToBytes(dataKeyB64))
      .then(function (dataKey) { return decryptBytes(dataKey, vault.payload, AAD_DATA); })
      .then(function (plain) { return { state: JSON.parse(dec(plain)), dataKeyB64: dataKeyB64 }; })
      .catch(function () { throw new Error('Session expiree.'); });
  }

  function resealVault(vault, state, dataKeyB64, now) {
    return importDataKey(b64ToBytes(dataKeyB64)).then(function (dataKey) {
      return encryptBytes(dataKey, enc(JSON.stringify(state)), AAD_DATA).then(function (payload) {
        var out = JSON.parse(JSON.stringify(vault));
        out.rev = (Number(vault.rev) || 0) + 1; out.updatedAt = (now || new Date()).toISOString(); out.payload = payload;
        return out;
      });
    });
  }

  function headers(extra) { return Object.assign({ apikey: SB_KEY, Authorization: 'Bearer ' + SB_KEY }, extra || {}); }
  function fetchVault() {
    var url = SB_URL + '/rest/v1/aigle?id=eq.' + ROW_ID + '&select=contenu';
    return global.fetch(url, { method: 'GET', headers: headers(), cache: 'no-store' }).then(function (res) {
      if (!res.ok) throw new Error('lecture_' + res.status);
      return res.json().then(function (rows) {
        if (!Array.isArray(rows) || !rows.length || !rows[0].contenu) throw new Error('donnees_absentes');
        return rows[0].contenu;
      });
    }, function () { throw new Error('reseau'); });
  }
  function saveVault(vault) {
    var url = SB_URL + '/rest/v1/aigle?id=eq.' + ROW_ID;
    return global.fetch(url, { method: 'PATCH', headers: headers({ 'Content-Type': 'application/json', Prefer: 'return=minimal' }), body: JSON.stringify({ contenu: vault }) }).then(function (res) {
      if (!res.ok) throw new Error('enregistrement_' + res.status);
      return true;
    }, function () { throw new Error('reseau'); });
  }

  global.PCVault = { SB_URL: SB_URL, ROW_ID: ROW_ID, ITERATIONS: ITERATIONS, createVault: createVault, unlockVault: unlockVault, unlockWithDataKey: unlockWithDataKey, resealVault: resealVault, fetchVault: fetchVault, saveVault: saveVault, bytesToB64: bytesToB64, b64ToBytes: b64ToBytes };
  if (typeof module !== 'undefined' && module.exports) module.exports = global.PCVault;
})(typeof window !== 'undefined' ? window : globalThis);
