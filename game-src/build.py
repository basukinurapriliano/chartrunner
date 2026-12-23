#!/usr/bin/env python3
"""Rakit game: game-src/game.template.html + game-src/sim.js
   -> public/game.html (dimainkan di browser)
   -> supabase/functions/submit-score/sim.js (dipakai Edge Function untuk verifikasi)
Jalankan ulang setiap kali sim.js atau template diubah:  python3 game-src/build.py"""
import os, shutil
root = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..')
src = os.path.join(root, 'game-src')
sim = open(os.path.join(src, 'sim.js'), encoding='utf-8').read()
tpl = open(os.path.join(src, 'game.template.html'), encoding='utf-8').read()
assert '/*__SIM__*/' in tpl
open(os.path.join(root, 'public', 'game.html'), 'w', encoding='utf-8').write(tpl.replace('/*__SIM__*/', sim))
fn = os.path.join(root, 'supabase', 'functions', 'submit-score')
os.makedirs(fn, exist_ok=True)
shutil.copy(os.path.join(src, 'sim.js'), os.path.join(fn, 'sim.js'))
print('selesai: public/game.html dan supabase/functions/submit-score/sim.js diperbarui')
