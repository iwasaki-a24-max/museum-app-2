# 使い方:  python tools/3D化.py            (public/friends-photos の写真を全部3D化)
#          python tools/3D化.py 写真1.jpg   (指定した写真だけ)
# 写真は Hugging Face の公開デモ(Hunyuan3D-2)に送られます。結果は public/models に保存され、
# アプリで「同じファイル名の写真」を登録すると自動でその3Dが使われます。
import json, os, shutil, sys, time
from gradio_client import Client, handle_file

root = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
photos_dir = os.path.join(root, 'public', 'friends-photos')
models_dir = os.path.join(root, 'public', 'models')
os.makedirs(models_dir, exist_ok=True)
index_path = os.path.join(models_dir, 'index.json')
index = json.load(open(index_path, encoding='utf-8')) if os.path.exists(index_path) else {}

targets = sys.argv[1:] or [os.path.join(photos_dir, f) for f in sorted(os.listdir(photos_dir)) if f.lower().endswith(('.jpg', '.jpeg', '.png', '.webp'))]
if not targets:
    sys.exit('public/friends-photos に写真を入れてください')

client = Client('tencent/Hunyuan3D-2', verbose=False)
for path in targets:
    base = os.path.splitext(os.path.basename(path))[0]
    for attempt in range(3):
        t = time.time()
        try:
            r = client.predict(caption=None, image=handle_file(path), mv_image_front=None, mv_image_back=None,
                               mv_image_left=None, mv_image_right=None, steps=10, guidance_scale=5.0, seed=1234,
                               octree_resolution=192, check_box_rembg=True, num_chunks=8000, randomize_seed=False,
                               api_name='/shape_generation')
            v = r[0]['value'] if isinstance(r[0], dict) else r[0]
            shutil.copy(v, os.path.join(models_dir, base + '.glb'))
            index[base] = base + '.glb'
            json.dump(index, open(index_path, 'w', encoding='utf-8'), ensure_ascii=False, indent=1)
            print(f'OK  {base}  ({time.time()-t:.0f}秒)', flush=True)
            break
        except Exception as e:
            msg = str(e)
            print(f'失敗 {base} (試行{attempt+1}): {msg[:120]}', flush=True)
            if 'ZeroGPU' in msg or 'quota' in msg.lower():
                print('  → 無料の生成枠が上限です。時間をおくか、Hugging Faceの無料アカウントでログインしてください。')
                break
            time.sleep(5)
