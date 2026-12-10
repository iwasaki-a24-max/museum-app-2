import { ChangeEvent, useEffect, useMemo, useRef, useState } from 'react'
import * as THREE from 'three'
import { OrbitControls } from 'three/addons/controls/OrbitControls.js'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'

type Page = 'home' | 'museum' | 'create' | 'collection' | 'social'
type DisplayType = 'frame' | 'case' | 'model'
type Artwork = {
  id: string
  title: string
  subtitle?: string
  description: string
  image: string
  display: DisplayType
  author: string
  year: string
  material: string
  history: string
  owner: string
  likes: number
  category?: '動物' | '食べ物' | '日用品' | '自然' | 'その他'
  room?: number
  createdAt?: string
  liked?: boolean
  imageKey?: string
  shape?: 'auto' | 'round' | 'flat' | 'plump'
  model?: string
  exchangeHistory?: string[]
}
type Museum = { name: string; curator: string; openedAt?: string }
const CURRENT_YEAR = String(new Date().getFullYear())
const todayString = () => new Date().toISOString().slice(0, 10)
const formatJapaneseDate = (date?: string) => {
  const value = date ? new Date(`${date}T00:00:00`) : new Date()
  return `${value.getFullYear()}年${value.getMonth()+1}月${value.getDate()}日`
}

const IMAGE_DB = 'museum-images-v1'
const imageStore = (mode: IDBTransactionMode) => new Promise<IDBObjectStore>((resolve, reject) => {
  const request = indexedDB.open(IMAGE_DB, 1)
  request.onupgradeneeded = () => request.result.createObjectStore('images')
  request.onerror = () => reject(request.error)
  request.onsuccess = () => resolve(request.result.transaction('images', mode).objectStore('images'))
})
const saveImage = async (key: string, blob: Blob) => {
  const store = await imageStore('readwrite')
  await new Promise<void>((resolve, reject) => { const request = store.put(blob, key); request.onsuccess = () => resolve(); request.onerror = () => reject(request.error) })
}
const readImage = async (key: string) => {
  const store = await imageStore('readonly')
  return new Promise<Blob | undefined>((resolve, reject) => { const request = store.get(key); request.onsuccess = () => resolve(request.result); request.onerror = () => reject(request.error) })
}

const ENTRANCE = '/museum-entrance.png'
const sampleSock = `data:image/svg+xml,${encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 800 600"><defs><linearGradient id="b" x2="0" y2="1"><stop stop-color="#b7aa9a"/><stop offset="1" stop-color="#796c60"/></linearGradient><pattern id="stripe" width="1" height="88" patternUnits="userSpaceOnUse"><rect width="800" height="44" fill="#f4f0e8"/><rect y="44" width="800" height="44" fill="#7297cc"/></pattern><filter id="s"><feDropShadow dx="8" dy="13" stdDeviation="12" flood-opacity=".35"/></filter></defs><rect width="800" height="600" fill="url(#b)"/><path d="M0 410 Q150 380 280 425 T800 400 V600H0Z" fill="#7c7064" opacity=".5"/><g transform="translate(290 90) rotate(16 110 220)" filter="url(#s)"><path d="M42 0h150l-18 270c-4 53 66 61 122 92 58 32 42 116-23 132-83 20-189-31-224-83-28-41 4-93 8-143z" fill="url(#stripe)"/><path d="M42 0h150v52H42z" fill="#527db9"/><path d="M57 268c45 32 78 40 119 4" fill="none" stroke="#5e86bd" stroke-width="8" opacity=".7"/></g><text x="40" y="555" font-family="serif" font-size="20" fill="#eee7dc">FOUND OBJECT</text></svg>`)}`

const initialArtwork: Artwork = {
  id: 'No.001',
  title: '相方募集中',
  subtitle: 'どこへいったのか',
  description: '洗濯機に入るまでは、確かに二人だった。相方が姿を消して以来、今日も一人で帰りを待ち続けている。',
  image: '/art-sock.png',
  display: 'model',
  author: '洗濯機（推定）',
  year: CURRENT_YEAR,
  material: '綿、ポリエステル、未練',
  history: '洗濯槽の隅で単独発見。相方の捜索は現在も継続中。',
  owner: '当館',
  likes: 12,
}

const corgiArtwork: Artwork = {
  id: 'No.002',
  title: '究極の脱力',
  subtitle: '何もしないという芸術',
  description: '何もしないという選択を極限まで追求した作品。床との一体化を試みた結果、もはや起き上がる意思すら感じられない。',
  image: '/art-corgi.png',
  display: 'model',
  author: '作者不詳（コーギー）',
  year: CURRENT_YEAR,
  material: '犬、日差し、圧倒的な無気力',
  history: '午後の日だまりで発見。本人の移動拒否により、その場を展示場所とした。',
  owner: '当館',
  likes: 28,
}

const gallerySamples: Artwork[] = [
  initialArtwork,
  corgiArtwork,
  {
    id: 'No.003',
    title: '大根の休日',
    subtitle: '畑を離れて',
    description: '二本の脚を得た大根が、労働からの一時的な解放を試みた作品。堂々とした立ち姿とは裏腹に、本人は今も煮物になる可能性を完全には否定できていない。',
    image: '/art-radish.png',
    display: 'model',
    author: '自然造形研究会',
    year: CURRENT_YEAR,
    material: '大根、葉、土、わずかな自立心',
    history: '近郊の畑で発見。人間に似た脚線美が評価され、土を落としすぎない状態で収蔵。',
    owner: '当館',
    likes: 19,
  },
  {
    id: 'No.004',
    title: '限界までの努力',
    subtitle: '最後の一滴を求めて',
    description: '最後の一滴まで使い切ろうとした人類の執念を記録した作品。これ以上絞ることは物理的に困難だが、持ち主はまだ諦めていない。',
    image: '/art-toothpaste.png',
    display: 'frame',
    author: '名もなき生活者',
    year: CURRENT_YEAR,
    material: '歯磨き粉チューブ、執念',
    history: '洗面台の隅で薄さ3ミリの状態で発見され、現状のまま額装。',
    owner: '当館',
    likes: 14,
  },
  {
    id: 'No.005',
    title: '終わらない朝食',
    subtitle: '積層する午前',
    description: '一枚で満足できなかった人間の欲望を、反復する円形によって表現した作品。鑑賞後に強い空腹を感じることがある。',
    image: '/art-pancakes.png',
    display: 'frame',
    author: '朝食担当者',
    year: CURRENT_YEAR,
    material: 'パンケーキ、バター、期待',
    history: '日曜午前、食べ始める直前のわずかな時間に撮影。',
    owner: '当館',
    likes: 21,
  },
  {
    id: 'No.006',
    title: '熟すことを忘れた午後',
    subtitle: '緑のままで',
    description: '熟すという社会的期待から静かに距離を置き、緑色のまま今日を終えようとする果実。成長を急かす現代への、丸く小さな抵抗である。',
    image: '/art-green-fruit.png',
    display: 'frame',
    author: '名もなき果樹',
    year: CURRENT_YEAR,
    material: '果皮、果肉、未完の決意',
    history: '台所の片隅で、食べ頃を待たれ続けているところを発見。',
    owner: '当館',
    likes: 11,
  },
]

const seedArtworks: Artwork[] = gallerySamples.map((artwork, index) => ({
  ...artwork,
  category: (['日用品','動物','自然','日用品','食べ物','自然'] as Artwork['category'][])[index],
  room: 1,
  createdAt: `${CURRENT_YEAR}-01-${String(index + 1).padStart(2, '0')}T10:00:00.000Z`,
  liked: false,
  exchangeHistory: [],
}))

const enrichArtwork = (artwork: Artwork, index: number): Artwork => ({
  ...artwork,
  subtitle: artwork.subtitle || '日常における小さな事件',
  category: artwork.category || 'その他',
  room: artwork.room || Math.floor(index / 10) + 1,
  createdAt: artwork.createdAt || new Date(Date.now() + index).toISOString(),
  liked: artwork.liked || false,
  exchangeHistory: artwork.exchangeHistory || [],
})

const navItems: { id: Page; label: string; icon: string }[] = [
  { id: 'home', label: 'ホーム', icon: 'home' },
  { id: 'museum', label: '美術館', icon: 'museum' },
  { id: 'create', label: '作品登録', icon: 'plus' },
  { id: 'collection', label: 'コレクション', icon: 'grid' },
  { id: 'social', label: '交流', icon: 'people' },
]

function Icon({ name, size = 22 }: { name: string; size?: number }) {
  const paths: Record<string, JSX.Element> = {
    home: <><path d="m3 11 9-8 9 8"/><path d="M5 10v10h14V10M9 20v-6h6v6"/></>,
    museum: <><path d="M3 9h18L12 3 3 9ZM5 9v9m4-9v9m6-9v9m4-9v9M3 21h18"/></>,
    plus: <><circle cx="12" cy="12" r="9"/><path d="M12 8v8M8 12h8"/></>,
    grid: <><rect x="3" y="3" width="7" height="7"/><rect x="14" y="3" width="7" height="7"/><rect x="3" y="14" width="7" height="7"/><rect x="14" y="14" width="7" height="7"/></>,
    people: <><circle cx="9" cy="8" r="3"/><circle cx="17" cy="10" r="2.5"/><path d="M3 20c0-4 2-7 6-7s6 3 6 7m1-5c3 0 5 2 5 5"/></>,
    arrow: <><path d="M5 12h14M14 7l5 5-5 5"/></>,
    camera: <><path d="M4 7h4l2-3h4l2 3h4v13H4z"/><circle cx="12" cy="13" r="4"/></>,
    heart: <path d="M20 8c0 5-8 11-8 11S4 13 4 8c0-5 6-6 8-2 2-4 8-3 8 2Z"/>,
    ticket: <><path d="M3 7h18v4a2 2 0 0 0 0 4v4H3v-4a2 2 0 0 0 0-4V7Z"/><path d="M13 7v12"/></>,
  }
  return <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden>{paths[name]}</svg>
}

function Onboarding({ onStart }: { onStart: () => void }) {
  const steps = [
    ['01', '開館する', '美術館の名前と館長名を決める。', 'door'],
    ['02', '見つける', '日常のくだらないものを撮影する。', 'street'],
    ['03', '芸術にする', 'AIが作品名と作品解説を考える。', 'spark'],
    ['04', '飾る', '自分の美術館に作品を展示する。', 'frame'],
    ['05', '楽しむ', '友達と鑑賞し、作品を交換する。', 'friends'],
  ]
  return <main className="onboarding">
    <section className="hero" style={{ backgroundImage: `linear-gradient(90deg,rgba(30,22,18,.91) 0%,rgba(30,22,18,.6) 43%,rgba(30,22,18,.08) 75%),url(${ENTRANCE})` }}>
      <div className="hero-content">
        <div className="eyebrow light"><span /> 館長募集中 <span /></div>
        <h1>展示するほどではない。<br/><em>だから、展示する。</em></h1>
        <div className="hero-subcopy">
          <p>必要なのは、芸術的センスではなく、<br/>どうでもいいものを見逃さない才能。</p>
          <p>価値があるかどうかなんて、<br/>飾ってから考えればいい。</p>
        </div>
        <button className="primary light-btn" onClick={onStart}>館長に就任する <Icon name="arrow" /></button>
      </div>
      <div className="entrance-sign" aria-label="どうでもいいもの美術館、The Museum of Nothing">
        <b>どうでもいいもの美術館</b>
        <small>THE MUSEUM OF NOTHING</small>
      </div>
      <div className="scroll-cue">HOW IT WORKS <span>↓</span></div>
    </section>
    <section className="how">
      <div className="eyebrow"><span /> はじめての館長ガイド <span /></div>
      <h2>一足の靴下が、<br/><em>名作になるまで。</em></h2>
      <p className="lead">道端の忘れものも、あなたの眼差しひとつで収蔵品になります。</p>
      <div className="steps">
        {steps.map((s, i) => <div className="step-wrap" key={s[0]}>
          <article className={`step-card ${i === 3 ? 'featured' : ''}`}>
            <div className={`step-visual ${s[3]}`}>
              {i === 0 && <div className="mini-door"><i /><b>どうでもいい<br/>美術館</b></div>}
              {i === 1 && <img src={sampleSock} alt="道端で見つけた片方の靴下" />}
              {i === 2 && <><img src={sampleSock} alt="" /><div className="ai-label">AI 鑑定中</div></>}
              {i === 3 && <div className="mini-frame"><img src={sampleSock} alt="額装された靴下" /></div>}
              {i === 4 && <><div className="mini-frame small"><img src={sampleSock} alt="" /></div><div className="people-shapes"><i/><i/><i/></div></>}
            </div>
            <div className="step-copy"><small>STEP {s[0]}</small><h3>{s[1]}</h3><p>{s[2]}</p></div>
          </article>
          {i < steps.length - 1 && <div className="step-arrow"><Icon name="arrow" /></div>}
        </div>)}
      </div>
      <div className="sock-journey"><span>FOUND</span><i/><span>CURATED</span><i/><span>EXHIBITED</span></div>
      <button className="primary" onClick={onStart}>館長になる <Icon name="arrow" /></button>
    </section>
  </main>
}

function Setup({ onOpen }: { onOpen: (museum: Museum) => void }) {
  const [museum, setMuseum] = useState<Museum>({ name: '', curator: '', openedAt: todayString() })
  const [opening, setOpening] = useState(false)
  const [certificate, setCertificate] = useState(false)
  const submit = () => {
    if (!museum.name.trim() || !museum.curator.trim()) return
    setOpening(true)
    window.setTimeout(() => setCertificate(true), 1100)
  }
  return <main className="setup-page">
    <header className="setup-header"><div className="brand-mark">M</div><span>どうでもいいもの美術館</span><small>開館準備室</small></header>
    <div className="setup-grid">
      <section className="setup-copy">
        <div className="eyebrow"><span/> OPENING PREPARATION</div>
        <h1>あなたの美術館を、<br/>開館しましょう。</h1>
        <p>名もなきものに、居場所と名前を。<br/>ここから、あなたは館長です。</p>
        <label>美術館の名前 <small>必須</small><input value={museum.name} onChange={e => setMuseum({...museum, name:e.target.value})} placeholder="例：あかりの珍品美術館" maxLength={24}/></label>
        <label>館長の名前 <small>必須</small><input value={museum.curator} onChange={e => setMuseum({...museum, curator:e.target.value})} placeholder="例：あかり" maxLength={16}/></label>
        <button className="primary" disabled={!museum.name.trim() || !museum.curator.trim()} onClick={submit}>開館する <Icon name="arrow"/></button>
        <p className="fine">入力内容はこの端末に保存され、あとから変更できます。</p>
      </section>
      <section className={`door-preview ${opening ? 'opening' : ''}`} style={{backgroundImage:`url(${ENTRANCE})`}}>
        <div className="museum-sign">{museum.name || 'あなたの美術館'}</div>
        <div className="door-glow"/>
        <div className="door-panel left"/>
        <div className="door-panel right"/>
        <div className="preview-caption">看板プレビュー <span>入力と同時に反映されます</span></div>
      </section>
    </div>
    {certificate && <div className="modal-backdrop">
      <div className="certificate">
        <button className="modal-x" onClick={() => { setCertificate(false); onOpen(museum) }}>×</button>
        <div className="cert-top">CERTIFICATE OF APPOINTMENT</div>
        <div className="cert-seal">M</div>
        <p>館 長 就 任 証 明 書</p>
        <h2>{museum.curator} 殿</h2>
        <div className="cert-rule"/>
        <p className="cert-body">あなたを「{museum.name}」の初代館長に任命します。<br/>くだらなさに敬意を払い、名もなきものを真剣に展示することをここに期待します。</p>
        <small>どうでもいいもの美術館協会<br/>{formatJapaneseDate(museum.openedAt)} 発行</small>
        <button className="primary" onClick={() => onOpen(museum)}>美術館へ入る <Icon name="arrow"/></button>
      </div>
    </div>}
  </main>
}

function Shell({ page, setPage, museum, children }: { page: Page; setPage: (p: Page)=>void; museum:Museum; children: React.ReactNode }) {
  return <div className="app-shell">
    <header className="topbar"><button className="logo" onClick={()=>setPage('home')}><b>M</b><span>{museum.name}<small>MUSEUM OF SMALL THINGS</small></span></button><div className="curator-chip">館長　{museum.curator}</div></header>
    <div className="page-content">{children}</div>
    <nav className="bottom-nav">{navItems.map(n=><button key={n.id} className={`${page===n.id?'active':''} ${n.id==='create'?'create-nav':''}`} onClick={()=>setPage(n.id)}><Icon name={n.icon}/><span>{n.label}</span></button>)}</nav>
  </div>
}

function Home({ museum, artworks, setPage, select }: {museum:Museum; artworks:Artwork[]; setPage:(p:Page)=>void; select:(a:Artwork)=>void}) {
  const count=artworks.length
  const rooms=Math.max(1,Math.min(4,Math.floor(count/10)+1))
  const inCurrent=count%10
  const remaining=10-inCurrent
  return <div className="home-page">
    <section className="home-hero" style={{backgroundImage:`linear-gradient(90deg,rgba(27,18,14,.83),rgba(27,18,14,.22)),url(${ENTRANCE})`}}>
      <div><small>MY MUSEUM</small><h1>{museum.name}</h1><p>館長：{museum.curator}</p><div className="hero-actions"><button className="primary light-btn" onClick={()=>setPage('museum')}>自分の美術館に入る <Icon name="arrow"/></button><button className="secondary dark" onClick={()=>setPage('create')}><Icon name="plus"/> 新しい作品をつくる</button></div></div>
      <div className="home-entrance-sign"><b>{museum.name}</b><small>THE MUSEUM OF NOTHING</small></div>
      <div className="open-ticket"><small>TODAY</small><b>開館中</b><span>10:00 — 18:00</span></div>
    </section>
    <section className="stats-row"><div><small>収蔵作品数</small><b>{count}</b><span>作品</span></div><div><small>展示室数</small><b>{rooms}</b><span>室</span></div><div><small>残り展示可能</small><b>{remaining}</b><span>作品</span></div><div className="progress-stat"><small>第{rooms+1}展示室の開放まで</small><b>{inCurrent}<span> / 10作品</span></b><i><em style={{width:`${inCurrent*10}%`}}/></i></div></section>
    <section className="dashboard-section">
      <div className="section-head"><div><small>RECENTLY ACQUIRED</small><h2>最近の収蔵作品</h2></div><button onClick={()=>setPage('collection')}>すべて見る <Icon name="arrow" size={18}/></button></div>
      {count===0 ? <div className="empty-state"><div className="empty-frame"><span>?</span></div><div><h3>館長、まだ展示するものがありません。</h3><p>そのへんに落ちている「どうでもいいもの」が、最初の名作になるかもしれません。</p><button className="primary" onClick={()=>setPage('create')}><Icon name="camera"/> 最初の作品をつくる</button></div></div> :
      <div className="art-grid">{[...artworks].sort((a,b)=>(b.createdAt||'').localeCompare(a.createdAt||'')).slice(0,4).map(a=><ArtworkCard key={a.id} artwork={a} onClick={()=>select(a)}/>)}</div>}
    </section>
  </div>
}

function ArtworkCard({ artwork, onClick }: {artwork:Artwork; onClick:()=>void}) {
  return <button className="art-card" onClick={onClick}><div className={`art-thumb ${artwork.display}`}><img src={artwork.image} alt={artwork.title}/></div><small>{artwork.id}　・　第{artwork.room||1}展示室</small><h3>『{artwork.title}』</h3><p>♡ {artwork.likes}　{likeTitle(artwork.likes)}</p></button>
}

const likeTitle=(likes:number)=>likes>=100?'伝説のどうでもいい作品':likes>=50?'どうでもいい界の名作':likes>=30?'どうでもよすぎる':likes>=10?'かなりどうでもいい':likes>=1?'ちょっとどうでもいい':'まだ知られていない名作'

function MuseumScene({ artworks, select, firstRoom }: { artworks: Artwork[]; select: (artwork: Artwork) => void; firstRoom: boolean }) {
  const mountRef = useRef<HTMLDivElement>(null)
  const selectRef = useRef(select)
  useEffect(() => { selectRef.current = select }, [select])

  useEffect(() => {
    const mount = mountRef.current
    if (!mount) return
    const scene = new THREE.Scene()
    scene.background = new THREE.Color(0x201914)
    scene.fog = new THREE.Fog(0x8b7966, 20, 39)
    const camera = new THREE.PerspectiveCamera(52, mount.clientWidth / mount.clientHeight, .1, 80)
    camera.position.set(0, 3.4, 11.5)

    const renderer = new THREE.WebGLRenderer({ antialias: true })
    renderer.setSize(mount.clientWidth, mount.clientHeight)
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2))
    renderer.shadowMap.enabled = true
    renderer.shadowMap.type = THREE.PCFSoftShadowMap
    renderer.toneMapping = THREE.ACESFilmicToneMapping
    renderer.toneMappingExposure = 1.15
    renderer.outputColorSpace = THREE.SRGBColorSpace
    mount.appendChild(renderer.domElement)

    const controls = new OrbitControls(camera, renderer.domElement)
    controls.target.set(0, 2.2, -7)
    controls.enableDamping = true
    controls.dampingFactor = .06
    controls.minDistance = 3
    controls.maxDistance = 22
    controls.maxPolarAngle = Math.PI * .49
    controls.minPolarAngle = Math.PI * .18
    controls.enablePan = true
    controls.panSpeed = .7

    const canvasTexture = (draw: (ctx: CanvasRenderingContext2D, size: number) => void, size = 512) => {
      const canvas = document.createElement('canvas')
      canvas.width = canvas.height = size
      const ctx = canvas.getContext('2d')!
      draw(ctx, size)
      const texture = new THREE.CanvasTexture(canvas)
      texture.wrapS = texture.wrapT = THREE.RepeatWrapping
      texture.colorSpace = THREE.SRGBColorSpace
      return texture
    }
    const floorTexture = canvasTexture((ctx, s) => {
      ctx.fillStyle = '#76503a'; ctx.fillRect(0, 0, s, s)
      for (let x = 0; x < s; x += 64) {
        ctx.fillStyle = x % 128 ? '#805940' : '#704a35'; ctx.fillRect(x, 0, 60, s)
        ctx.strokeStyle = '#4c3024'; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(x + 62, 0); ctx.lineTo(x + 62, s); ctx.stroke()
        for (let y = 20; y < s; y += 80) {
          ctx.strokeStyle = '#9a7154'; ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(x + 8, y); ctx.bezierCurveTo(x + 30, y - 9, x + 38, y + 8, x + 55, y); ctx.stroke()
        }
      }
    })
    floorTexture.repeat.set(5, 8)
    const wallTexture = canvasTexture((ctx, s) => {
      ctx.fillStyle = '#ddd0b9'; ctx.fillRect(0, 0, s, s)
      for (let i = 0; i < 3500; i++) {
        const a = Math.random() * .08
        ctx.fillStyle = `rgba(74,56,42,${a})`; ctx.fillRect(Math.random() * s, Math.random() * s, 1, 1)
      }
    })
    wallTexture.repeat.set(4, 2)
    const floor = new THREE.Mesh(new THREE.PlaneGeometry(20, 34), new THREE.MeshStandardMaterial({ map: floorTexture, roughness: .58, metalness: .03 }))
    floor.rotation.x = -Math.PI / 2; floor.position.z = -7; floor.receiveShadow = true; scene.add(floor)
    const wallMaterial = new THREE.MeshStandardMaterial({ map: wallTexture, color: 0xf0e4cf, roughness: .92 })
    const backWall = new THREE.Mesh(new THREE.BoxGeometry(20, 8, .35), wallMaterial)
    backWall.position.set(0, 4, -23.5); backWall.receiveShadow = true; scene.add(backWall)
    const leftWall = new THREE.Mesh(new THREE.BoxGeometry(.35, 8, 34), wallMaterial)
    leftWall.position.set(-10, 4, -7); leftWall.receiveShadow = true; scene.add(leftWall)
    const rightWall = leftWall.clone(); rightWall.position.x = 10; scene.add(rightWall)
    const ceiling = new THREE.Mesh(new THREE.PlaneGeometry(20, 34), new THREE.MeshStandardMaterial({ color: 0xd8cbb6, roughness: 1 }))
    ceiling.rotation.x = Math.PI / 2; ceiling.position.set(0, 8, -7); scene.add(ceiling)

    scene.add(new THREE.HemisphereLight(0xffefd1, 0x2f231e, 1.45))
    const spots: THREE.SpotLight[] = []
    ;[[-5, -4], [4, -4], [-6, -13], [5, -15], [0, -21]].forEach(([x, z]) => {
      const spot = new THREE.SpotLight(0xffd393, 70, 16, .5, .65, 1.2)
      spot.position.set(x, 7.6, z + 2); spot.target.position.set(x, .5, z)
      spot.castShadow = true; spot.shadow.mapSize.set(512, 512)
      scene.add(spot, spot.target); spots.push(spot)
      const fixture = new THREE.Mesh(new THREE.CylinderGeometry(.12, .18, .42, 16), new THREE.MeshStandardMaterial({ color: 0x2c211c, metalness: .6 }))
      fixture.position.set(x, 7.7, z + 2); fixture.rotation.x = .35; scene.add(fixture)
    })
    const spinners: THREE.Object3D[] = []
    const clickTargets: THREE.Object3D[] = []
    const tag = (object: THREE.Object3D, artwork: Artwork) => {
      object.traverse(child => { child.userData.artwork = artwork; clickTargets.push(child) })
    }
    const makeLabel = (title: string, number: string) => {
      const canvas = document.createElement('canvas'); canvas.width = 512; canvas.height = 150
      const ctx = canvas.getContext('2d')!; ctx.fillStyle = '#f3ecdf'; ctx.fillRect(0, 0, 512, 150)
      ctx.strokeStyle = '#9a8978'; ctx.lineWidth = 4; ctx.strokeRect(4, 4, 504, 142)
      ctx.fillStyle = '#392a24'; ctx.textAlign = 'center'; ctx.font = '24px serif'; ctx.fillText(number, 256, 43)
      ctx.font = 'bold 38px serif'; ctx.fillText(`『${title}』`, 256, 100)
      const texture = new THREE.CanvasTexture(canvas); texture.colorSpace = THREE.SRGBColorSpace
      return new THREE.Mesh(new THREE.PlaneGeometry(2.5, .73), new THREE.MeshBasicMaterial({ map: texture }))
    }
    const podiumMaterial = new THREE.MeshStandardMaterial({ color: 0xc9baa4, roughness: .72 })
    const brass = new THREE.MeshStandardMaterial({ color: 0x9b7444, metalness: .72, roughness: .3 })

    const loader = new THREE.TextureLoader()
    const glassMaterial = new THREE.MeshPhysicalMaterial({ color: 0xd8f3f1, transparent: true, opacity: .13, roughness: .05, transmission: .88, thickness: .07, metalness: 0 })
    if (firstRoom) {
    // No.001: a genuinely modeled striped sock, solemnly protected by a glass case.
    const sockWork = artworks[0]
    const sockGroup = new THREE.Group(); sockGroup.position.set(-4.2, 1.85, -4.7); sockGroup.rotation.y = .22
    const white = new THREE.MeshStandardMaterial({ color: 0xf5f1e8, roughness: .82 })
    const blue = new THREE.MeshStandardMaterial({ color: 0x6d91c8, roughness: .82 })
    for (let i = 0; i < 6; i++) {
      const band = new THREE.Mesh(new THREE.CylinderGeometry(.43, .47, .42, 32), i % 2 ? white : blue)
      band.position.y = i * .4; band.castShadow = true; sockGroup.add(band)
    }
    const heel = new THREE.Mesh(new THREE.SphereGeometry(.48, 24, 16), white); heel.scale.set(1, .85, 1); heel.castShadow = true; sockGroup.add(heel)
    for (let i = 0; i < 5; i++) {
      const foot = new THREE.Mesh(new THREE.CylinderGeometry(.44 - i * .025, .46 - i * .025, .42, 32), i % 2 ? blue : white)
      foot.rotation.z = Math.PI / 2; foot.position.set(.35 + i * .36, -.04, 0); foot.castShadow = true; sockGroup.add(foot)
    }
    const toe = new THREE.Mesh(new THREE.SphereGeometry(.38, 24, 16), blue); toe.position.x = 2.15; toe.scale.x = 1.25; toe.castShadow = true; sockGroup.add(toe)
    const sockStand = new THREE.Mesh(new THREE.CylinderGeometry(.035, .035, 1.35, 12), brass); sockStand.position.y = -.6; sockGroup.add(sockStand)
    const sockBase = new THREE.Mesh(new THREE.CylinderGeometry(.5, .6, .08, 32), brass); sockBase.position.y = -1.28; sockBase.castShadow = true; sockGroup.add(sockBase)
    scene.add(sockGroup); tag(sockGroup, sockWork)
    const podium1 = new THREE.Mesh(new THREE.BoxGeometry(4.4, 1.05, 3.7), podiumMaterial); podium1.position.set(-4.2, .52, -4.7); podium1.castShadow = podium1.receiveShadow = true; scene.add(podium1); tag(podium1, sockWork)
    const glass = new THREE.Mesh(new THREE.BoxGeometry(4.1, 4.1, 3.4), glassMaterial); glass.position.set(-4.2, 2.7, -4.7); scene.add(glass); tag(glass, sockWork)
    const glassEdges = new THREE.LineSegments(new THREE.EdgesGeometry(glass.geometry), new THREE.LineBasicMaterial({ color: 0x8ca4a0, transparent: true, opacity: .65 })); glassEdges.position.copy(glass.position); scene.add(glassEdges)
    const label1 = makeLabel(sockWork.title, sockWork.id); label1.position.set(-4.2, .7, -2.82); label1.rotation.x = -.08; scene.add(label1); tag(label1, sockWork)

    // No.002: the supplied photograph is preserved as-is on a low three-dimensional display.
    const corgiWork = artworks[1]
    const podium2 = new THREE.Mesh(new THREE.BoxGeometry(4.7, .55, 5.5), podiumMaterial); podium2.position.set(4.1, .28, -6.1); podium2.castShadow = podium2.receiveShadow = true; scene.add(podium2); tag(podium2, corgiWork)
    new THREE.TextureLoader().load(corgiWork.image, texture => {
      texture.colorSpace = THREE.SRGBColorSpace
      const dog = new THREE.Mesh(new THREE.PlaneGeometry(3.25, 4.35), new THREE.MeshStandardMaterial({ map: texture, roughness: .72, side: THREE.DoubleSide }))
      dog.rotation.x = -Math.PI / 2; dog.rotation.z = -.08; dog.position.set(4.1, .585, -6.1); dog.receiveShadow = true; scene.add(dog); tag(dog, corgiWork)
    })
    const label2 = makeLabel(corgiWork.title, corgiWork.id); label2.position.set(4.1, .64, -3.31); label2.rotation.x = -.08; scene.add(label2); tag(label2, corgiWork)

    // No.003 uses the photographic reference as a high-quality pseudo-3D cutout until a GLB is connected.
    const radishWork = artworks[2]
    const podium3 = new THREE.Mesh(new THREE.BoxGeometry(3.2, .85, 3.1), podiumMaterial); podium3.position.set(0, .43, -6); podium3.castShadow = podium3.receiveShadow = true; scene.add(podium3); tag(podium3, radishWork)
    const glass3 = new THREE.Mesh(new THREE.BoxGeometry(3, 3.8, 2.9), glassMaterial); glass3.position.set(0, 2.55, -6); scene.add(glass3); tag(glass3, radishWork)
    loader.load(radishWork.image, texture => {
      texture.colorSpace = THREE.SRGBColorSpace
      const radish = new THREE.Mesh(new THREE.PlaneGeometry(2.1, 2.75), new THREE.MeshStandardMaterial({ map: texture, transparent: true, roughness: .7, side: THREE.DoubleSide }))
      radish.position.set(0, 2.05, -5.92); scene.add(radish); tag(radish, radishWork)
    })
    const label3 = makeLabel(radishWork.title, radishWork.id); label3.position.set(0, .62, -4.42); label3.rotation.x = -.08; scene.add(label3); tag(label3, radishWork)
    }

    const fitSize = (texture: THREE.Texture, maxW: number, maxH: number) => {
      const img = texture.image as { width: number; height: number }
      const ratio = (img.width || 1) / (img.height || 1)
      let w = maxW, h = w / ratio
      if (h > maxH) { h = maxH; w = h * ratio }
      return { w, h }
    }
    // Every artwork after the three hand-modelled ones is placed according to its display type:
    // 'frame' -> framed picture on the side walls, otherwise -> pedestal + glass case with a spinning photo.
    let wallCount = 0, caseCount = 0
    artworks.slice(firstRoom ? 3 : 0).forEach(artwork => {
      if (artwork.display === 'frame') {
        const i = wallCount++ % 8
        const side = i % 2 ? 1 : -1
        const z = -9.5 - Math.floor(i / 2) * 3.6
        const frameGroup = new THREE.Group()
        frameGroup.position.set(side * 9.72, 3.4, z); frameGroup.rotation.y = side > 0 ? -Math.PI / 2 : Math.PI / 2
        const frame = new THREE.Mesh(new THREE.BoxGeometry(3.2, 2.7, .18), new THREE.MeshStandardMaterial({ color: 0x4b3025, roughness: .45, metalness: .08 }))
        frame.castShadow = true; frameGroup.add(frame)
        loader.load(artwork.image, texture => {
          texture.colorSpace = THREE.SRGBColorSpace
          const { w, h } = fitSize(texture, 2.75, 2.25)
          frame.scale.set((w + .45) / 3.2, (h + .45) / 2.7, 1)
          const picture = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshStandardMaterial({ map: texture, roughness: .68 }))
          picture.position.z = .105; frameGroup.add(picture); tag(picture, artwork)
        })
        const plaque = makeLabel(artwork.title, artwork.id); plaque.scale.set(.55, .55, .55); plaque.position.set(0, -1.75, .11); frameGroup.add(plaque)
        const wallLight = new THREE.PointLight(0xffd393, 7, 6); wallLight.position.set(0, .5, 2.2); frameGroup.add(wallLight)
        scene.add(frameGroup); tag(frameGroup, artwork)
      } else {
        const i = caseCount++ % 6
        const side = i % 2 ? -1 : 1
        const x = side > 0 ? 4.2 : -7.9, z = -9.8 - Math.floor(i / 2) * 4.5
        const podium = new THREE.Mesh(new THREE.BoxGeometry(2.7, .9, 2.7), podiumMaterial); podium.position.set(x, .45, z); podium.castShadow = podium.receiveShadow = true; scene.add(podium); tag(podium, artwork)
        const caseGlass = new THREE.Mesh(new THREE.BoxGeometry(2.5, 3.5, 2.5), glassMaterial); caseGlass.position.set(x, .9 + 1.75, z); scene.add(caseGlass); tag(caseGlass, artwork)
        const caseEdges = new THREE.LineSegments(new THREE.EdgesGeometry(caseGlass.geometry), new THREE.LineBasicMaterial({ color: 0x8ca4a0, transparent: true, opacity: .65 })); caseEdges.position.copy(caseGlass.position); scene.add(caseEdges)
        const spinner = new THREE.Group(); spinner.position.set(x, .9, z); scene.add(spinner); spinners.push(spinner)
        const base = new THREE.Mesh(new THREE.CylinderGeometry(.55, .65, .08, 32), brass); base.position.y = .04; spinner.add(base)
        const stand = new THREE.Mesh(new THREE.CylinderGeometry(.03, .03, .5, 12), brass); stand.position.y = .3; spinner.add(stand)
        loader.load(artwork.image, texture => {
          texture.colorSpace = THREE.SRGBColorSpace
          const { w, h } = fitSize(texture, 1.9, 2.3)
          const edge = new THREE.MeshStandardMaterial({ color: 0xf3ecdf, roughness: .6 })
          const face = new THREE.MeshStandardMaterial({ map: texture, roughness: .6 })
          const photo = new THREE.Mesh(new THREE.BoxGeometry(w, h, .08), [edge, edge, edge, edge, face, face])
          photo.position.y = .55 + h / 2; photo.castShadow = true; spinner.add(photo); tag(photo, artwork)
        })
        const caseLabel = makeLabel(artwork.title, artwork.id); caseLabel.scale.set(.8, .8, .8); caseLabel.position.set(x, .55, z + 1.38); caseLabel.rotation.x = -.08; scene.add(caseLabel); tag(caseLabel, artwork)
        const caseLight = new THREE.PointLight(0xffd393, 9, 7); caseLight.position.set(x, 5.2, z + 1); scene.add(caseLight)
        tag(spinner, artwork)
      }
    })

    const raycaster = new THREE.Raycaster()
    const pointer = new THREE.Vector2()
    let pointerStart = { x: 0, y: 0 }
    const onPointerDown = (event: PointerEvent) => { pointerStart = { x: event.clientX, y: event.clientY } }
    const onPointerUp = (event: PointerEvent) => {
      if (Math.hypot(event.clientX - pointerStart.x, event.clientY - pointerStart.y) > 8) return
      const rect = renderer.domElement.getBoundingClientRect()
      pointer.x = ((event.clientX - rect.left) / rect.width) * 2 - 1
      pointer.y = -((event.clientY - rect.top) / rect.height) * 2 + 1
      raycaster.setFromCamera(pointer, camera)
      const hit = raycaster.intersectObjects(clickTargets, false).find(item => item.object.userData.artwork)
      if (hit) selectRef.current(hit.object.userData.artwork)
    }
    renderer.domElement.addEventListener('pointerdown', onPointerDown)
    renderer.domElement.addEventListener('pointerup', onPointerUp)
    const onKey = (event: KeyboardEvent) => {
      if (!['w', 'a', 's', 'd', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(event.key)) return
      const forward = new THREE.Vector3(); camera.getWorldDirection(forward); forward.y = 0; forward.normalize()
      const right = new THREE.Vector3().crossVectors(forward, camera.up).normalize()
      const movement = new THREE.Vector3()
      if (event.key === 'w' || event.key === 'ArrowUp') movement.add(forward)
      if (event.key === 's' || event.key === 'ArrowDown') movement.sub(forward)
      if (event.key === 'a' || event.key === 'ArrowLeft') movement.sub(right)
      if (event.key === 'd' || event.key === 'ArrowRight') movement.add(right)
      movement.multiplyScalar(.65); camera.position.add(movement); controls.target.add(movement)
    }
    window.addEventListener('keydown', onKey)
    const resize = new ResizeObserver(() => {
      camera.aspect = mount.clientWidth / mount.clientHeight; camera.updateProjectionMatrix()
      renderer.setSize(mount.clientWidth, mount.clientHeight)
    })
    resize.observe(mount)
    let animation = 0
    const render = () => { spinners.forEach(o => { o.rotation.y += .008 }); controls.update(); renderer.render(scene, camera); animation = requestAnimationFrame(render) }
    render()
    return () => {
      cancelAnimationFrame(animation); resize.disconnect(); window.removeEventListener('keydown', onKey)
      renderer.domElement.removeEventListener('pointerdown', onPointerDown); renderer.domElement.removeEventListener('pointerup', onPointerUp)
      controls.dispose(); renderer.dispose(); floorTexture.dispose(); wallTexture.dispose()
      scene.traverse(object => {
        if (object instanceof THREE.Mesh) {
          object.geometry.dispose()
          const materials = Array.isArray(object.material) ? object.material : [object.material]
          materials.forEach(material => { if ('map' in material && material.map) material.map.dispose(); material.dispose() })
        }
      })
      mount.removeChild(renderer.domElement)
    }
  }, [artworks, firstRoom])
  return <div className="museum-3d-canvas" ref={mountRef} aria-label="自由に視点を動かせる3D展示室" />
}


// --- Background removal: turns "a photo of an object" into the object itself, shown as a pseudo-3D solid. ---
const trimTransparent = async (blob: Blob): Promise<Blob> => {
  const bmp = await createImageBitmap(blob)
  const c = document.createElement('canvas'); c.width = bmp.width; c.height = bmp.height
  const ctx = c.getContext('2d', { willReadFrequently: true })!; ctx.drawImage(bmp, 0, 0)
  const img0 = ctx.getImageData(0, 0, c.width, c.height)
  const { data } = img0
  // clean-up: drop detached specks/splashes, then erode the outline by 1px to lose the light halo
  {
    const W = c.width, H = c.height
    const m = new Uint8Array(W * H)
    for (let i = 0; i < W * H; i++) m[i] = data[i * 4 + 3] > 128 ? 1 : 0
    keepBlobs(m, W, H, .08)
    const m2 = new Uint8Array(W * H)
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
      const i = y * W + x
      if (!m[i]) continue
      const edge = x === 0 || y === 0 || x === W - 1 || y === H - 1 || !m[i - 1] || !m[i + 1] || !m[i - W] || !m[i + W]
      m2[i] = edge ? 0 : 1
    }
    for (let i = 0; i < W * H; i++) data[i * 4 + 3] = m2[i] ? 255 : 0
    ctx.putImageData(img0, 0, 0)
  }
  let x0 = c.width, y0 = c.height, x1 = 0, y1 = 0
  for (let y = 0; y < c.height; y++) for (let x = 0; x < c.width; x++) if (data[(y * c.width + x) * 4 + 3] > 24) { if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y }
  if (x1 <= x0 || y1 <= y0) return blob
  const out = document.createElement('canvas'); out.width = x1 - x0 + 1; out.height = y1 - y0 + 1
  out.getContext('2d')!.drawImage(c, x0, y0, out.width, out.height, 0, 0, out.width, out.height)
  return new Promise<Blob>(resolve => out.toBlob(b => resolve(b || blob), 'image/png'))
}
const cutCache = new Map<string, Promise<string>>()
const getCutout = (artwork: Artwork) => {
  const k = artwork.imageKey || artwork.image
  if (!cutCache.has(k)) cutCache.set(k, (async () => {
    const store = artwork.imageKey || (artwork.image.startsWith('/') ? `path${artwork.image}` : '')
    if (store) { try { const cached = await readImage(`cut-${store}`); if (cached) return URL.createObjectURL(cached) } catch { /* ignore */ } }
    const { removeBackground } = await import('@imgly/background-removal')
    const srcBlob = await (await fetch(artwork.image)).blob()
    const bmp0 = await createImageBitmap(srcBlob)
    const sc = Math.min(1, 640 / Math.max(bmp0.width, bmp0.height))
    const small = document.createElement('canvas'); small.width = Math.round(bmp0.width * sc); small.height = Math.round(bmp0.height * sc)
    small.getContext('2d')!.drawImage(bmp0, 0, 0, small.width, small.height)
    const smallBlob = await new Promise<Blob>(resolve => small.toBlob(b => resolve(b || srcBlob), 'image/png'))
    const raw = await removeBackground(smallBlob, { publicPath: `${location.origin}/imgly/`, model: 'small', output: { format: 'image/png' } })
    const blob = await trimTransparent(raw)
    if (store) { try { await saveImage(`cut-${store}`, blob) } catch { /* ignore */ } }
    return URL.createObjectURL(blob)
  })())
  return cutCache.get(k)!
}
// ---- robustness helpers: every solid must be watertight and opaque, whatever the photo ----
const fillHoles = (mask: Uint8Array, gw: number, gh: number) => {
  const outside = new Uint8Array(gw * gh)
  const stack: number[] = []
  const push = (x: number, y: number) => { const i = y * gw + x; if (!mask[i] && !outside[i]) { outside[i] = 1; stack.push(i) } }
  for (let x = 0; x < gw; x++) { push(x, 0); push(x, gh - 1) }
  for (let y = 0; y < gh; y++) { push(0, y); push(gw - 1, y) }
  while (stack.length) {
    const i = stack.pop()!; const x = i % gw, y = (i - x) / gw
    if (x > 0) push(x - 1, y); if (x < gw - 1) push(x + 1, y); if (y > 0) push(x, y - 1); if (y < gh - 1) push(x, y + 1)
  }
  for (let i = 0; i < mask.length; i++) if (!outside[i]) mask[i] = 1
}
const keepBlobs = (mask: Uint8Array, gw: number, gh: number, minRatio: number) => {
  const comp = new Int32Array(gw * gh).fill(-1)
  const sizes: number[] = []
  for (let i0 = 0; i0 < mask.length; i0++) {
    if (!mask[i0] || comp[i0] >= 0) continue
    const id = sizes.length; let size = 0; const st = [i0]; comp[i0] = id
    while (st.length) {
      const i = st.pop()!; size++; const x = i % gw, y = (i - x) / gw
      for (const [ox, oy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const xx = x + ox, yy = y + oy; if (xx < 0 || yy < 0 || xx >= gw || yy >= gh) continue; const j = yy * gw + xx; if (mask[j] && comp[j] < 0) { comp[j] = id; st.push(j) } }
    }
    sizes.push(size)
  }
  const biggest = Math.max(0, ...sizes)
  for (let i = 0; i < mask.length; i++) mask[i] = comp[i] >= 0 && sizes[comp[i]] >= biggest * minRatio ? 1 : 0
}
// Fully opaque texture: transparent pixels take the colour of the nearest opaque pixel, so no hole can ever show.
const bleedTexture = (img: HTMLImageElement) => {
  const scale = Math.min(1, 1024 / Math.max(img.naturalWidth, img.naturalHeight))
  const w = Math.max(2, Math.round(img.naturalWidth * scale)), h = Math.max(2, Math.round(img.naturalHeight * scale))
  const c = document.createElement('canvas'); c.width = w; c.height = h
  const ctx = c.getContext('2d', { willReadFrequently: true })!; ctx.drawImage(img, 0, 0, w, h)
  const im = ctx.getImageData(0, 0, w, h); const d = im.data
  const src = new Int32Array(w * h).fill(-1)
  for (let i = 0; i < w * h; i++) if (d[i * 4 + 3] > 128) src[i] = i
  const relax = (i: number, j: number) => { if (src[j] >= 0 && src[i] < 0) src[i] = src[j] }
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const i = y * w + x; if (src[i] < 0) { if (x > 0) relax(i, i - 1); if (y > 0) relax(i, i - w) } }
  for (let y = h - 1; y >= 0; y--) for (let x = w - 1; x >= 0; x--) { const i = y * w + x; if (src[i] < 0) { if (x < w - 1) relax(i, i + 1); if (y < h - 1) relax(i, i + w) } }
  for (let i = 0; i < w * h; i++) { const j = src[i] >= 0 ? src[i] : i; d[i * 4] = d[j * 4]; d[i * 4 + 1] = d[j * 4 + 1]; d[i * 4 + 2] = d[j * 4 + 2]; d[i * 4 + 3] = 255 }
  ctx.putImageData(im, 0, 0)
  return c
}
// Builds a real inflated mesh from the cut-out silhouette: thickness follows distance to the edge,
// so thin parts stay thin and bulky parts swell. Front/back are textured with the photo; it can be viewed from any angle.
function buildInflatedMesh(img: HTMLImageElement, plump = false) {
  const N = 300
  const iw = img.naturalWidth, ih = img.naturalHeight
  const gw = iw >= ih ? N : Math.max(12, Math.round(N * iw / ih))
  const gh = ih > iw ? N : Math.max(12, Math.round(N * ih / iw))
  const c = document.createElement('canvas'); c.width = gw; c.height = gh
  const cx = c.getContext('2d', { willReadFrequently: true })!; cx.drawImage(img, 0, 0, gw, gh)
  const px = cx.getImageData(0, 0, gw, gh).data
  const mask = new Uint8Array(gw * gh)
  for (let i = 0; i < gw * gh; i++) mask[i] = px[i * 4 + 3] > 128 ? 1 : 0
  fillHoles(mask, gw, gh); keepBlobs(mask, gw, gh, .03)
  const INF = 1e6
  const d = new Float32Array(gw * gh)
  for (let i = 0; i < d.length; i++) d[i] = mask[i] ? INF : 0
  const at = (x: number, y: number) => (x < 0 || y < 0 || x >= gw || y >= gh) ? 0 : d[y * gw + x]
  for (let y = 0; y < gh; y++) for (let x = 0; x < gw; x++) { const i = y * gw + x; if (d[i]) d[i] = Math.min(d[i], at(x - 1, y) + 1, at(x, y - 1) + 1, at(x - 1, y - 1) + 1.414, at(x + 1, y - 1) + 1.414) }
  for (let y = gh - 1; y >= 0; y--) for (let x = gw - 1; x >= 0; x--) { const i = y * gw + x; if (d[i]) d[i] = Math.min(d[i], at(x + 1, y) + 1, at(x, y + 1) + 1, at(x + 1, y + 1) + 1.414, at(x - 1, y + 1) + 1.414) }
  const big = Math.max(gw, gh)
  const Wd = 2 * gw / big, Hd = 2 * gh / big, cell = 2 / big
  const Rc = (plump ? .42 : .2) * Math.min(Wd, Hd)
  let z = new Float32Array(gw * gh)
  for (let i = 0; i < z.length; i++) { const dd = Math.max(0, d[i] - 1) * cell; z[i] = dd > 0 ? Rc * Math.tanh(dd / Rc) : 0 }
  for (let pass = 0; pass < (plump ? 7 : 3); pass++) {
    const nz = new Float32Array(z.length)
    for (let y = 0; y < gh; y++) for (let x = 0; x < gw; x++) {
      const i = y * gw + x
      if (!mask[i] || d[i] <= 1) continue
      let sum = z[i] * 4, w = 4
      for (const [ox, oy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const xx = x + ox, yy = y + oy; if (xx >= 0 && yy >= 0 && xx < gw && yy < gh) { sum += z[yy * gw + xx]; w++ } }
      nz[i] = sum / w
    }
    z = nz
  }
  const count = gw * gh
  const pos = new Float32Array(count * 2 * 3), uv = new Float32Array(count * 2 * 2)
  for (let y = 0; y < gh; y++) for (let x = 0; x < gw; x++) {
    const i = y * gw + x, u = x / (gw - 1), v = 1 - y / (gh - 1)
    const X = (u - .5) * Wd, Y = (v - .5) * Hd
    pos.set([X, Y, z[i]], i * 3); pos.set([X, Y, -z[i]], (count + i) * 3)
    uv.set([u, v], i * 2); uv.set([u, v], (count + i) * 2)
  }
  const idx: number[] = []
  for (let y = 0; y < gh - 1; y++) for (let x = 0; x < gw - 1; x++) {
    const a = y * gw + x, b = a + 1, c2 = a + gw, e = c2 + 1
    if (!(mask[a] && mask[b] && mask[c2] && mask[e])) continue
    idx.push(a, c2, b, b, c2, e)
    idx.push(count + a, count + b, count + c2, count + b, count + e, count + c2)
  }
  if (idx.length < 30) throw new Error('empty silhouette')
  const geo = new THREE.BufferGeometry()
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3)); geo.setAttribute('uv', new THREE.BufferAttribute(uv, 2)); geo.setAttribute('backCol', new THREE.BufferAttribute(new Float32Array(count * 2 * 4), 4)); geo.setAttribute('uvB', new THREE.BufferAttribute(uv.slice(), 2)); geo.setIndex(idx)
  geo.computeVertexNormals()
  return { geo, Wd, Hd }
}
// Rotationally symmetric things (plates, pancakes, pears, bottles...) are rebuilt as a solid of revolution around the
// vertical axis so every cross-section is round. Returns null when the silhouette is not symmetric enough.
function tryLatheMesh(img: HTMLImageElement, force = false) {
  const N = 200
  const iw = img.naturalWidth, ih = img.naturalHeight
  const gw = iw >= ih ? N : Math.max(12, Math.round(N * iw / ih))
  const gh = ih > iw ? N : Math.max(12, Math.round(N * ih / iw))
  const c = document.createElement('canvas'); c.width = gw; c.height = gh
  const cx = c.getContext('2d', { willReadFrequently: true })!; cx.drawImage(img, 0, 0, gw, gh)
  const px = cx.getImageData(0, 0, gw, gh).data
  // keep only the largest connected blob (drops splashes / specks left by the background removal)
  const raw = new Uint8Array(gw * gh)
  for (let i = 0; i < raw.length; i++) raw[i] = px[i * 4 + 3] > 128 ? 1 : 0
  fillHoles(raw, gw, gh)
  const comp = new Int32Array(gw * gh).fill(-1)
  let best = -1, bestSize = 0, nComp = 0
  for (let i0 = 0; i0 < raw.length; i0++) {
    if (!raw[i0] || comp[i0] >= 0) continue
    const stack = [i0]; comp[i0] = nComp; let size = 0
    while (stack.length) {
      const i = stack.pop()!; size++
      const x = i % gw, y = (i - x) / gw
      for (const [ox, oy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const xx = x + ox, yy = y + oy; if (xx < 0 || yy < 0 || xx >= gw || yy >= gh) continue; const j = yy * gw + xx; if (raw[j] && comp[j] < 0) { comp[j] = nComp; stack.push(j) } }
    }
    if (size > bestSize) { bestSize = size; best = nComp }
    nComp++
  }
  const solid = (x: number, y: number) => comp[y * gw + x] === best
  const xmin: number[] = [], xmax: number[] = []
  for (let y = 0; y < gh; y++) {
    let lo = -1, hi = -1
    for (let x = 0; x < gw; x++) if (solid(x, y)) { if (lo < 0) lo = x; hi = x }
    xmin.push(lo); xmax.push(hi)
  }
  const widths = xmin.map((lo, y) => lo < 0 ? 0 : xmax[y] - lo + 1)
  const sortedW = [...widths].filter(w => w > 0).sort((p, q) => q - p)
  if (!sortedW.length) return null
  const wideThr = sortedW[Math.floor(sortedW.length * .25)]
  let sumC = 0, cntC = 0
  widths.forEach((w, y) => { if (w >= wideThr) { sumC += (xmin[y] + xmax[y]) / 2; cntC++ } })
  const axis = sumC / cntC
  let r = xmin.map((lo, y) => lo < 0 ? 0 : (xmax[y] - lo + 1) / 2)
  for (let pass = 0; pass < 2; pass++) r = r.map((_, y) => { let sum = 0, w = 0; for (let k = -1; k <= 1; k++) { const yy = y + k; if (yy >= 0 && yy < gh) { sum += r[yy]; w++ } } return sum / w })
  let inter = 0, uni = 0
  for (let y = 0; y < gh; y++) for (let x = 0; x < gw; x++) { const a = solid(x, y), b = Math.abs(x - axis) <= r[y]; if (a && b) inter++; if (a || b) uni++ }
  // solidity = area / convex-hull area. Gloves, keys, spoons (fingers, handles, notches) are concave -> not a solid of revolution.
  const hullPts: number[][] = []
  let area = 0
  for (let y = 0; y < gh; y++) { if (xmin[y] >= 0) { hullPts.push([xmin[y], y], [xmax[y] + 1, y]); for (let x = xmin[y]; x <= xmax[y]; x++) if (solid(x, y)) area++ } }
  hullPts.sort((p1, p2) => p1[0] - p2[0] || p1[1] - p2[1])
  const cross = (o: number[], a: number[], b: number[]) => (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0])
  const lower: number[][] = [], upper: number[][] = []
  for (const q of hullPts) { while (lower.length >= 2 && cross(lower[lower.length - 2], lower[lower.length - 1], q) <= 0) lower.pop(); lower.push(q) }
  for (const q of [...hullPts].reverse()) { while (upper.length >= 2 && cross(upper[upper.length - 2], upper[upper.length - 1], q) <= 0) upper.pop(); upper.push(q) }
  const hull = lower.slice(0, -1).concat(upper.slice(0, -1))
  let hullArea = 0
  for (let k = 0; k < hull.length; k++) { const a = hull[k], b = hull[(k + 1) % hull.length]; hullArea += a[0] * b[1] - b[0] * a[1] }
  hullArea = Math.abs(hullArea) / 2
  const solidity = area / Math.max(1, hullArea)
  if (!force && (inter / Math.max(1, uni) < .9 || solidity < .93)) return null
  const big = Math.max(gw, gh)
  const Wd = 2 * gw / big, Hd = 2 * gh / big, cell = 2 / big
  const rows: number[] = []
  for (let y = 0; y < gh; y++) if (r[y] > 0) rows.push(y)
  if (rows.length < 4) return null
  const M = 72
  const ys = [rows[0] - .5, ...rows, rows[rows.length - 1] + .5]
  const rr = [0, ...rows.map(y => r[y]), 0]
  // average colour of every row (the unseen sides/back are blended toward it instead of smearing the photo's edge pixels)
  let rowCol: number[][] = []
  for (let y = 0; y < gh; y++) {
    let rs = 0, gs = 0, bs = 0, n = 0
    for (let x = 0; x < gw; x++) if (solid(x, y)) { const k = (y * gw + x) * 4; rs += px[k]; gs += px[k + 1]; bs += px[k + 2]; n++ }
    rowCol.push(n ? [rs / n, gs / n, bs / n] : [-1, -1, -1])
  }
  for (let y = 1; y < gh; y++) if (rowCol[y][0] < 0) rowCol[y] = rowCol[y - 1]
  for (let y = gh - 2; y >= 0; y--) if (rowCol[y][0] < 0) rowCol[y] = rowCol[y + 1]
  for (let pass = 0; pass < 4; pass++) rowCol = rowCol.map((_, y) => [0, 1, 2].map(ch => (rowCol[Math.max(0, y - 1)][ch] + 2 * rowCol[y][ch] + rowCol[Math.min(gh - 1, y + 1)][ch]) / 4))
  const lin = (v: number) => Math.pow(Math.max(0, v) / 255, 2.2)
  const backCol = new Float32Array(ys.length * M * 4)
  const smooth = (e0: number, e1: number, x: number) => { const t = Math.min(1, Math.max(0, (x - e0) / (e1 - e0))); return t * t * (3 - 2 * t) }
  for (let i = 0; i < ys.length; i++) for (let j = 0; j < M; j++) {
    const th = j / M * Math.PI * 2, phi = Math.min(th, Math.PI * 2 - th)
    const col = rowCol[Math.min(gh - 1, Math.max(0, Math.round(ys[i])))]
    backCol.set([lin(col[0]), lin(col[1]), lin(col[2]), smooth(.55, 1.0, phi)], (i * M + j) * 4)
  }
  const pos = new Float32Array(ys.length * M * 3), uv = new Float32Array(ys.length * M * 2), uvB = new Float32Array(ys.length * M * 2)
  for (let i = 0; i < ys.length; i++) for (let j = 0; j < M; j++) {
    const th = j / M * Math.PI * 2
    const R = rr[i] * cell
    const X = Math.sin(th) * R, Z = Math.cos(th) * R, Y = (.5 - ys[i] / (gh - 1)) * Hd
    const k = i * M + j
    pos.set([X, Y, Z], k * 3)
    uv.set([axis / (gw - 1) + X / Wd, 1 - ys[i] / (gh - 1)], k * 2)
    // sides/back: sweep back and forth over the undistorted middle of the photo, so the pattern wraps all the way round
    uvB.set([axis / (gw - 1) + (.55 * R * Math.sin(2 * th)) / Wd, 1 - ys[i] / (gh - 1)], k * 2)
  }
  const idx: number[] = []
  for (let i = 0; i < ys.length - 1; i++) for (let j = 0; j < M; j++) {
    const a = i * M + j, b = i * M + (j + 1) % M, c2 = (i + 1) * M + j, e = (i + 1) * M + (j + 1) % M
    idx.push(a, c2, b, b, c2, e)
  }
  const geo = new THREE.BufferGeometry()
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3)); geo.setAttribute('uv', new THREE.BufferAttribute(uv, 2)); geo.setAttribute('backCol', new THREE.BufferAttribute(backCol, 4)); geo.setAttribute('uvB', new THREE.BufferAttribute(uvB, 2)); geo.setIndex(idx)
  geo.computeVertexNormals()
  return { geo, Wd, Hd }
}
// ---- Real 3D: an AI-generated mesh (GLB) is aligned to the photo and coloured from it ----
async function buildFromGlb(url: string, img: HTMLImageElement) {
  const gltf: any = await new GLTFLoader().loadAsync(url)
  const parts: number[][] = []
  const idxParts: number[][] = []
  let offset = 0
  gltf.scene.updateMatrixWorld(true)
  gltf.scene.traverse((o: any) => {
    if (!o.isMesh) return
    const g = o.geometry.clone(); g.applyMatrix4(o.matrixWorld)
    const pa = g.getAttribute('position'); const arr: number[] = []
    for (let i = 0; i < pa.count; i++) arr.push(pa.getX(i), pa.getY(i), pa.getZ(i))
    const ix: number[] = []
    if (g.index) for (let i = 0; i < g.index.count; i++) ix.push(g.index.getX(i) + offset)
    else for (let i = 0; i < pa.count; i++) ix.push(i + offset)
    parts.push(arr); idxParts.push(ix); offset += pa.count
  })
  const pos0 = new Float32Array(parts.flat()); const index = idxParts.flat()
  if (pos0.length < 9) throw new Error('empty glb')
  // silhouette of the photo (cut-out) on a small grid
  const G = 48
  const mc = document.createElement('canvas'); mc.width = G; mc.height = G
  const mx = mc.getContext('2d', { willReadFrequently: true })!; mx.drawImage(img, 0, 0, G, G)
  const md = mx.getImageData(0, 0, G, G).data
  const photoMask = new Uint8Array(G * G); for (let i = 0; i < G * G; i++) photoMask[i] = md[i * 4 + 3] > 128 ? 1 : 0
  fillHoles(photoMask, G, G)
  // the generator outputs Y-up with the photo's viewpoint on +Z, so no re-orientation is needed
  const n = pos0.length / 3
  void photoMask
  const m = new THREE.Matrix4()
  const pos = new Float32Array(pos0.length); const v = new THREE.Vector3()
  let x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9, z0 = 1e9, z1 = -1e9
  for (let i = 0; i < n; i++) { v.set(pos0[i * 3], pos0[i * 3 + 1], pos0[i * 3 + 2]).applyMatrix4(m); pos.set([v.x, v.y, v.z], i * 3); x0 = Math.min(x0, v.x); x1 = Math.max(x1, v.x); y0 = Math.min(y0, v.y); y1 = Math.max(y1, v.y); z0 = Math.min(z0, v.z); z1 = Math.max(z1, v.z) }
  // normalise: height 2, centred
  const sc = 2 / (y1 - y0 || 1)
  const cxm = (x0 + x1) / 2, czm = (z0 + z1) / 2, cym = (y0 + y1) / 2
  for (let i = 0; i < n; i++) { pos[i * 3] = (pos[i * 3] - cxm) * sc; pos[i * 3 + 1] = (pos[i * 3 + 1] - cym) * sc; pos[i * 3 + 2] = (pos[i * 3 + 2] - czm) * sc }
  const Wd = (x1 - x0) * sc, Hd = 2
  const geo = new THREE.BufferGeometry()
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3)); geo.setIndex(index); geo.computeVertexNormals()
  // colours: project the photo from the front; sides/back fade to the row-average colour
  const tex = bleedTexture(img); const tw = tex.width, th = tex.height
  const td = tex.getContext('2d')!.getImageData(0, 0, tw, th).data
  // row-average colour from OPAQUE pixels only (the object itself, not the beige background)
  const ac = document.createElement('canvas'); ac.width = tw; ac.height = th
  const actx = ac.getContext('2d', { willReadFrequently: true })!; actx.drawImage(img, 0, 0, tw, th)
  const ad = actx.getImageData(0, 0, tw, th).data
  const rowAvg: number[][] = []
  for (let y = 0; y < th; y++) {
    let r = 0, g = 0, b = 0, c = 0
    for (let x = 0; x < tw; x += 2) { const k = (y * tw + x) * 4; if (ad[k + 3] > 128) { r += td[k]; g += td[k + 1]; b += td[k + 2]; c++ } }
    rowAvg.push(c > 3 ? [r / c, g / c, b / c] : [-1, -1, -1])
  }
  for (let y = 1; y < th; y++) if (rowAvg[y][0] < 0) rowAvg[y] = rowAvg[y - 1]
  for (let y = th - 2; y >= 0; y--) if (rowAvg[y][0] < 0) rowAvg[y] = rowAvg[y + 1]
  for (let pass = 0; pass < 25; pass++) for (let y = 1; y < th - 1; y++) for (let ch = 0; ch < 3; ch++) rowAvg[y][ch] = (rowAvg[y - 1][ch] + 2 * rowAvg[y][ch] + rowAvg[y + 1][ch]) / 4
  // sides/back use the object's overall colour (a single calm tone), not per-row noise
  { let gr = 0, gg = 0, gb = 0, gc = 0
    for (let y = 0; y < th; y += 2) for (let x = 0; x < tw; x += 2) { const k = (y * tw + x) * 4; if (ad[k + 3] > 200) { gr += td[k]; gg += td[k + 1]; gb += td[k + 2]; gc++ } }
    if (gc) for (let y = 0; y < th; y++) rowAvg[y] = [gr / gc, gg / gc, gb / gc] }
  const nrm = geo.getAttribute('normal'); const col = new Float32Array(n * 3)
  const lin = (c: number) => Math.pow(c / 255, 2.2)
  const smooth = (e0: number, e1: number, x: number) => { const t = Math.min(1, Math.max(0, (x - e0) / (e1 - e0))); return t * t * (3 - 2 * t) }
  // per-row silhouette of the mesh (x range at each height) and of the photo, so the photo is warped to fit the mesh row by row
  const B = 200
  const mMin = new Array(B).fill(1e9), mMax = new Array(B).fill(-1e9)
  for (let i = 0; i < n; i++) { const bb = Math.min(B - 1, Math.max(0, Math.floor((pos[i * 3 + 1] + 1) / 2 * B))); mMin[bb] = Math.min(mMin[bb], pos[i * 3]); mMax[bb] = Math.max(mMax[bb], pos[i * 3]) }
  for (let b = 1; b < B; b++) if (mMin[b] > 1e8) { mMin[b] = mMin[b - 1]; mMax[b] = mMax[b - 1] }
  for (let b = B - 2; b >= 0; b--) if (mMin[b] > 1e8) { mMin[b] = mMin[b + 1]; mMax[b] = mMax[b + 1] }
  for (let pass = 0; pass < 8; pass++) for (let b = 1; b < B - 1; b++) { mMin[b] = (mMin[b - 1] + 2 * mMin[b] + mMin[b + 1]) / 4; mMax[b] = (mMax[b - 1] + 2 * mMax[b] + mMax[b + 1]) / 4 }
  const pL: number[] = [], pR: number[] = []
  for (let y = 0; y < th; y++) { let lo = -1, hi = -1; for (let x = 0; x < tw; x++) if (ad[(y * tw + x) * 4 + 3] > 128) { if (lo < 0) lo = x; hi = x } pL.push(lo); pR.push(hi) }
  for (let y = 1; y < th; y++) if (pL[y] < 0) { pL[y] = pL[y - 1]; pR[y] = pR[y - 1] }
  for (let y = th - 2; y >= 0; y--) if (pL[y] < 0) { pL[y] = pL[y + 1]; pR[y] = pR[y + 1] }
  for (let pass = 0; pass < 10; pass++) for (let y = 1; y < th - 1; y++) { pL[y] = (pL[y - 1] + 2 * pL[y] + pL[y + 1]) / 4; pR[y] = (pR[y - 1] + 2 * pR[y] + pR[y + 1]) / 4 }
  for (let i = 0; i < n; i++) {
    const vv = (pos[i * 3 + 1] + 1) / 2
    const py_ = Math.min(th - 1, Math.max(0, Math.round((1 - vv) * (th - 1))))
    const bb = Math.min(B - 1, Math.max(0, Math.floor(vv * B)))
    const t = (pos[i * 3] - mMin[bb]) / ((mMax[bb] - mMin[bb]) || 1)
    const inset = Math.min(6, Math.max(0, (pR[py_] - pL[py_]) / 8))
    const fx = Math.round(pL[py_] + inset + Math.min(1, Math.max(0, t)) * (pR[py_] - pL[py_] - 2 * inset))
    let cr = 0, cg = 0, cb = 0, cn = 0
    for (let dy = -3; dy <= 3; dy += 3) for (let dx = -3; dx <= 3; dx += 3) {
      const xx = Math.min(tw - 1, Math.max(0, fx + dx)), yy = Math.min(th - 1, Math.max(0, py_ + dy)); const kk = (yy * tw + xx) * 4
      cr += td[kk]; cg += td[kk + 1]; cb += td[kk + 2]; cn++
    }
    const ra = rowAvg[py_]
    const w = smooth(.05, .3, Math.abs(nrm.getZ(i)))
    col.set([lin(ra[0] + (cr / cn - ra[0]) * w), lin(ra[1] + (cg / cn - ra[1]) * w), lin(ra[2] + (cb / cn - ra[2]) * w)], i * 3)
  }
  geo.setAttribute('color', new THREE.BufferAttribute(col, 3))
  return { geo, Wd, Hd }
}
function SolidObject({ artwork }: { artwork: Artwork }) {
  const [src, setSrc] = useState('')
  const [failed, setFailed] = useState(false)
  const mountRef = useRef<HTMLDivElement>(null)
  useEffect(() => {
    let alive = true; setSrc(''); setFailed(false)
    getCutout(artwork).then(u => { if (alive) setSrc(u) }).catch(e => { console.error('cutout failed', e); cutCache.delete(artwork.imageKey || artwork.image); if (alive) setFailed(true) })
    return () => { alive = false }
  }, [artwork.id, artwork.image])
  useEffect(() => {
    const mount = mountRef.current
    if (!src || !mount) return
    let raf = 0, disposed = false
    const cleanups: (() => void)[] = []
    const img = new Image()
    img.onload = async () => {
      if (disposed) return
      try {
        const shape = artwork.shape || 'auto'
        let built: { geo: any; Wd: number; Hd: number } | null = null
        let useVertexColors = false
        if (artwork.model) { try { built = await buildFromGlb(artwork.model, img); useVertexColors = true } catch (e) { console.error('glb failed, falling back', e) } }
        if (disposed) return
        if (!built) built = ((shape === 'flat' || shape === 'plump') ? null : tryLatheMesh(img, shape === 'round')) || buildInflatedMesh(img, shape === 'plump')
        const { geo, Wd, Hd } = built
        const scene = new THREE.Scene()
        const camera = new THREE.PerspectiveCamera(30, mount.clientWidth / Math.max(1, mount.clientHeight), .1, 50)
        camera.position.set(0, 0, 6.6); camera.lookAt(0, 0, 0)
        const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true })
        renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2)); renderer.setSize(mount.clientWidth, mount.clientHeight); renderer.setClearColor(0x000000, 0)
        renderer.outputColorSpace = THREE.SRGBColorSpace
        mount.appendChild(renderer.domElement); renderer.domElement.className = 'solid-canvas'
        const tex = new THREE.CanvasTexture(bleedTexture(img)); tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 4
        const mat = new THREE.MeshStandardMaterial(useVertexColors ? { vertexColors: true, roughness: .6, metalness: .02, side: THREE.DoubleSide } : { map: tex, roughness: .62, metalness: .02, side: THREE.DoubleSide })
        if (!useVertexColors) mat.onBeforeCompile = shader => {
          shader.vertexShader = shader.vertexShader
            .replace('#include <common>', ['#include <common>', 'attribute vec4 backCol;', 'attribute vec2 uvB;', 'varying vec4 vBackCol;', 'varying vec2 vUvB;'].join(String.fromCharCode(10)))
            .replace('#include <begin_vertex>', ['#include <begin_vertex>', 'vBackCol = backCol;', 'vUvB = uvB;'].join(String.fromCharCode(10)))
          shader.fragmentShader = shader.fragmentShader
            .replace('#include <common>', ['#include <common>', 'varying vec4 vBackCol;', 'varying vec2 vUvB;'].join(String.fromCharCode(10)))
            .replace('#include <map_fragment>', ['#include <map_fragment>', 'vec4 tb = texture2D(map, vUvB);', 'diffuseColor.rgb = mix(diffuseColor.rgb, tb.rgb, vBackCol.a);'].join(String.fromCharCode(10)))
        }
        const mesh = new THREE.Mesh(geo, mat)
        const fit = Math.min(2.85 / Hd, 3.3 / Wd, 1.9)
        mesh.scale.setScalar(fit)
        const pivot = new THREE.Group(); pivot.add(mesh); pivot.position.y = -1.62 + (Hd * fit) / 2; scene.add(pivot)
        scene.add(new THREE.AmbientLight(0xfff1dd, 1.7))
        const key = new THREE.DirectionalLight(0xffe2b8, 3); key.position.set(2.5, 3.5, 4); scene.add(key)
        const rim = new THREE.DirectionalLight(0xbcd4ff, .8); rim.position.set(-3, 1, -3); scene.add(rim)
        const resize = new ResizeObserver(() => { camera.aspect = mount.clientWidth / Math.max(1, mount.clientHeight); camera.updateProjectionMatrix(); renderer.setSize(mount.clientWidth, mount.clientHeight) })
        resize.observe(mount)
        const tick = () => { pivot.rotation.y += .012; renderer.render(scene, camera); raf = requestAnimationFrame(tick) }
        tick()
        cleanups.push(() => { resize.disconnect(); renderer.dispose(); geo.dispose(); mat.dispose(); tex.dispose(); if (renderer.domElement.parentNode === mount) mount.removeChild(renderer.domElement) })
      } catch (e) { console.error('solid build failed', e); setFailed(true) }
    }
    img.src = src
    return () => { disposed = true; cancelAnimationFrame(raf); cleanups.forEach(f => f()) }
  }, [src, artwork.shape])
  if (failed) return <img className="solid-fallback" src={artwork.image} alt={artwork.title}/>
  if (!src) return <div className="solid-wait"><i/>立体化しています…</div>
  return <div className="solid-stage" ref={mountRef} aria-label={artwork.title}/>
}
const FRAME_SLOTS=[{key:'pancake',x:885,y:277,w:80,h:101},{key:'fruit',x:1039,y:293,w:59,h:89},{key:'right',x:1550,y:296,w:64,h:84}]
function MuseumRoom({ museum, artworks, select }: {museum:Museum; artworks:Artwork[]; select:(a:Artwork)=>void}) {
  const [view, setView] = useState<'gallery'|'walk'>('gallery')
  const [room,setRoom]=useState(1)
  const roomCount=Math.max(1,Math.min(4,Math.floor(artworks.length/10)+1))
  const shown=useMemo(()=>artworks.filter(a=>(a.room||1)===room).slice(0,10),[artworks,room])
  useEffect(()=>{if(room>roomCount)setRoom(roomCount)},[room,roomCount])
  const gx=(v:number)=>`${v/1672*100}%`
  const gy=(v:number)=>`${v/941*100}%`
  const slotOf:{[k:string]:Artwork|undefined}={}
  const unplaced:Artwork[]=[]
  if(room===1){
    ;[...shown.slice(6)].reverse().forEach(a=>{
      if(a.display!=='frame'&&!slotOf.sock){slotOf.sock=a;return}
      const f=FRAME_SLOTS.find(x=>!slotOf[x.key])
      if(f)slotOf[f.key]=a;else unplaced.push(a)
    })
  }
  return <div className="museum-page real-room">
    <div className="room-heading"><div><small>ROOM {String(room).padStart(2,'0')}</small><h1>第{room}展示室</h1><p>{museum.name}　館長：{museum.curator}</p></div><div className="room-heading-actions"><div className="room-tabs">{Array.from({length:Math.min(4,roomCount)},(_,i)=>i+1).map(n=><button key={n} className={room===n?'active':''} onClick={()=>{setRoom(n);setView('gallery')}}>第{n}室</button>)}</div><div className="room-view-switch"><button className={view==='gallery'?'active':''} onClick={()=>setView('gallery')}>高品質展示ビュー</button><button className={view==='walk'?'active':''} onClick={()=>setView('walk')}>3Dウォーク</button></div></div></div>
    <div className={`scene-wrap ${view==='gallery'?'photo-mode':''}`}>
      {view === 'gallery' ? <>
        <div className="gallery-stage">
          <img className="gallery-photo" src="/gallery-reference.png" alt="温かみのある第1展示室"/>
          <div className="photo-museum-sign"><b>{museum.name}</b><span>{museum.curator.toUpperCase()}'S MUSEUM</span></div>
          {room===1&&shown.slice(0,6).map((artwork,i)=>(i===0&&slotOf.sock)||(i===4&&slotOf.pancake)||(i===5&&slotOf.fruit)?null:<button key={artwork.id} className={`art-hotspot hotspot-${i+1}`} onClick={()=>select(artwork)}><span>{artwork.id}</span><b>{artwork.title}</b></button>)}
          {room===1&&slotOf.sock&&<>
            <div className="g-patch" style={{left:gx(200),top:gy(300),width:gx(280),height:gy(275)}}><img src="/gallery-reference.png" alt="" style={{width:`${1672/84*100}%`,height:`${941/275*100}%`,left:`-${112/84*100}%`,top:`-${300/275*100}%`}}/></div>
            <button className="g-solid" style={{left:gx(130),top:gy(268),width:gx(375),height:gy(326)}} onClick={()=>select(slotOf.sock!)} title={slotOf.sock.title}><SolidObject artwork={slotOf.sock}/></button>
            <button className="g-plaque" style={{left:gx(258),top:gy(647),width:gx(207),height:gy(133)}} onClick={()=>select(slotOf.sock!)}><small>{slotOf.sock.id}</small><b>{slotOf.sock.title}</b><em>〜{slotOf.sock.subtitle}〜</em></button>
          </>}
          {room===1&&FRAME_SLOTS.map(f=>slotOf[f.key]?<button key={f.key} className="g-frame-photo" style={{left:gx(f.x),top:gy(f.y),width:gx(f.w),height:gy(f.h)}} onClick={()=>select(slotOf[f.key]!)} title={slotOf[f.key]!.title}><img src={slotOf[f.key]!.image} alt={slotOf[f.key]!.title}/></button>:null)}
          {room===1&&unplaced.length>0&&<div className="new-acquisitions"><small>NEW ACQUISITIONS</small>{unplaced.map(a=><button key={a.id} onClick={()=>select(a)}><img src={a.image} alt=""/><span>{a.title}</span></button>)}</div>}
        </div>
        {room>1&&<div className="dynamic-room-display">{shown.map(a=><ArtworkCard key={a.id} artwork={a} onClick={()=>select(a)}/>)}</div>}
        {room<roomCount&&<button className="arch-next" onClick={()=>setRoom(room+1)}>アーチの先へ　　第{room+1}展示室 →</button>}
        <div className="photo-view-note"><b>HIGH QUALITY PSEUDO 3D</b><span>作品を選択できます。自由移動は「3Dウォーク」をご利用ください。</span></div>
      </> : <>
        <MuseumScene artworks={shown} select={select} firstRoom={room===1}/>
        <div className="scene-nameplate"><small>{museum.name}</small><b>第{room}展示室</b><span>CURATOR　{museum.curator}</span></div>
        <div className="scene-controls"><b>館内を歩く</b><span>ドラッグ：視点移動</span><span>ホイール：近づく</span><span>W A S D：移動</span></div>
        <div className="scene-demo"><b>3D DEMO</b><span>写真由来の立体作品は疑似3D展示です</span></div>
      </>}
    </div>
    <div className="room-footer"><span><b>{shown.length}</b> / 10 展示中</span><div><i style={{width:`${shown.length*10}%`}}/></div><p>{artworks.length%10!==0 ? `あと${10-artworks.length%10}作品でアーチの先に第${roomCount+1}展示室が開放されます` : '館長、おめでとうございます。新しい展示室が開放されました！'}</p></div>
  </div>
}

function CreateArtwork({ museum, onSave, onVisit }: {museum:Museum; onSave:(a:Artwork)=>void; onVisit:()=>void}) {
  const [step,setStep]=useState(1)
  const [image,setImage]=useState('')
  const [analyzing,setAnalyzing]=useState(false)
  const [dragging,setDragging]=useState(false)
  const [error,setError]=useState('')
  const [title,setTitle]=useState('')
  const [subtitle,setSubtitle]=useState('')
  const [description,setDescription]=useState('')
  const [display,setDisplay]=useState<DisplayType>('frame')
  const [shape,setShape]=useState<'auto'|'round'|'flat'|'plump'>('auto')
  const [category,setCategory]=useState<Artwork['category']>('その他')
  const albumRef=useRef<HTMLInputElement>(null)
  const cameraRef=useRef<HTMLInputElement>(null)
  const imageKeyRef=useRef('')
  const fileNameRef=useRef('')
  const chooseFile=(file?:File)=>{
    if(!file)return
    if(!['image/jpeg','image/png','image/webp'].includes(file.type)){setError('JPG・PNG・WebP形式の写真を選んでください。');return}
    if(file.size>10*1024*1024){setError('写真のサイズは10MB以内にしてください。');return}
    setError('');fileNameRef.current=file.name.replace(/\.[^.]+$/,'')
    const img=new Image();const url=URL.createObjectURL(file)
    img.onload=()=>{const c=document.createElement('canvas');const scale=Math.min(1,1400/img.width);c.width=img.width*scale;c.height=img.height*scale;c.getContext('2d')!.drawImage(img,0,0,c.width,c.height);c.toBlob(async blob=>{if(!blob)return;const key=`image-${Date.now()}-${Math.random().toString(36).slice(2)}`;await saveImage(key,blob);imageKeyRef.current=key;const shownUrl=URL.createObjectURL(blob);setImage(shownUrl);void getCutout({image:shownUrl,imageKey:key} as Artwork).catch(()=>{});URL.revokeObjectURL(url)},'image/webp',.84)}
    img.src=url
  }
  const loadFile=(e:ChangeEvent<HTMLInputElement>)=>chooseFile(e.target.files?.[0])
  const removePhoto=()=>{setImage('');imageKeyRef.current='';setTitle('');setSubtitle('');setDescription('');setStep(1)}
  const analyze=()=>{if(!image)return;setAnalyzing(true);setStep(2);const candidates=[
    ['静かなる待機','役割を待つということ','本来の役割を見失いながらも、なおそこに在り続ける姿を捉えた作品。日用品と芸術の境界について問いかけているように見えるが、本人はおそらく何も考えていない。'],
    ['予期せぬ独立','ひとりで立つ午後','誰にも注目されない日常の片隅で、静かに自立を宣言する瞬間を記録した作品。大げさな決意とは裏腹に、置かれた場所から一歩も動いていない。'],
    ['用途からの逃走','働かないものの肖像','効率と生産性を求め続ける現代社会に対し、本来の用途を一時停止することで静かな抵抗を示した作品。何もしない自由の重さを、堂々と背負っている。'],
  ];window.setTimeout(()=>{const choice=candidates[(Date.now()+image.length)%candidates.length];setTitle(choice[0]);setSubtitle(choice[1]);setDescription(choice[2]);setAnalyzing(false);setStep(3)},1300)}
  const save=async()=>{let model:string|undefined;try{const idx=await (await fetch('/models/index.json',{cache:'no-store'})).json();const f=idx[fileNameRef.current];if(f)model='/models/'+f}catch{/* no pre-made 3D */};onSave({id:'pending',model,title,subtitle,description,image,imageKey:imageKeyRef.current,display,shape,author:museum.curator,year:String(new Date().getFullYear()),material:display==='frame'?'デジタル写真、日常、偶然':'写真、疑似立体加工、日常の発見',history:`${museum.curator}館長により日常生活の中で発見され、${museum.name}へ収蔵。`,owner:museum.name,likes:0,liked:false,category,createdAt:new Date().toISOString(),exchangeHistory:[]});setStep(5)}
  const stepLabels=['写真を選ぶ','AI芸術化','情報を確認','展示方法','登録完了']
  const guide=[
    ['/art-radish.png','写真を選ぶ','片方だけの靴下、変な大根、寝転がる犬。日常のどうでもいいものを選びます。'],
    ['/art-radish.png','AI学芸員による芸術化','デモ学芸員が、ユーモアのある作品名と大真面目な解説を提案します。'],
    ['/art-toothpaste.png','作品情報を確認','作品名、サブタイトル、解説を館長自身の言葉で仕上げます。'],
    ['/gallery-reference.png','展示方法を選ぶ','木製額縁の写真作品、またはガラスケースの立体作品風から選びます。'],
    ['/museum-entrance.png','登録して展示','完成した名作が、あなたの展示室に収蔵されます。'],
  ]
  return <div className="create-page museum-intake">
    <div className="intake-heading"><div><small>NEW ACQUISITION · {museum.name}</small><h1>新しい作品を登録</h1><p>あなたの「どうでもいいもの」を、世界に一つだけの芸術作品に。</p></div><span>受付担当　{museum.curator} 館長</span></div>
    <div className="create-steps four five">{stepLabels.map((label,i)=><div key={label} className={`${step===i+1?'current':''} ${step>i+1?'done':''}`}><b>{i+1}</b><span>{label}</span>{i<4&&<i/>}</div>)}</div>
    <div className="create-workspace intake-workspace">
      <section className="upload-panel antique-frame-panel">
        <div className={`gold-frame ${dragging?'dragging':''}`} onDragOver={e=>{e.preventDefault();setDragging(true)}} onDragLeave={()=>setDragging(false)} onDrop={e=>{e.preventDefault();setDragging(false);chooseFile(e.dataTransfer.files[0])}}>
          {!image?<div className="upload-box">
            <div className="upload-picture-icon"><Icon name="camera" size={34}/></div>
            <h2>あなたの名作を見つけましたか？</h2>
            <p>日常のどうでもいいものを撮影するか、<br/>アルバムから写真を選んでください。</p>
            <button className="primary intake-primary" onClick={()=>albumRef.current?.click()}>写真を選ぶ <Icon name="arrow" size={18}/></button>
            <div className="upload-actions"><button onClick={()=>cameraRef.current?.click()}><Icon name="camera"/> カメラで撮影</button><button onClick={()=>albumRef.current?.click()}><Icon name="grid"/> アルバムから選ぶ</button></div>
            <small>または、写真をここにドラッグ＆ドロップ</small>
          </div>:<div className="selected-image framed-selection"><img src={image} alt="選択した作品"/><div className="selection-actions"><button onClick={()=>albumRef.current?.click()}>写真を変更</button><button className="remove-photo" onClick={removePhoto}>写真を削除</button>{step===1&&<button className="primary" onClick={analyze}>AI芸術化へ進む <Icon name="arrow" size={18}/></button>}</div></div>}
        </div>
        {error&&<p className="upload-error">{error}</p>}
        <p className="file-note">JPG・PNG・WebP／最大10MB</p>
        <input ref={albumRef} type="file" accept="image/jpeg,image/png,image/webp" hidden onChange={loadFile}/>
        <input ref={cameraRef} type="file" accept="image/jpeg,image/png,image/webp" capture="environment" hidden onChange={loadFile}/>
      </section>
      <section className="editor-panel intake-guide">
        {step===1&&<><h2><span/>登録の流れ<span/></h2><div className="guide-list">{guide.map((g,i)=><article key={g[1]}><img src={g[0]} alt=""/><b>{i+1}</b><div><small>STEP {String(i+1).padStart(2,'0')}</small><h3>{g[1]}</h3><p>{g[2]}</p></div></article>)}</div></>}
        {step===2&&<div className="ai-processing"><div className="ai-orbit"><i/><i/><i/><Icon name="museum" size={34}/></div><small>DEMO AI CURATOR</small><h2>作品候補を考えています</h2><p>外部AI APIは未接続です。写真を実際に分析せず、複数の学芸員風デモ候補から提案します。</p></div>}
        {step===3&&<div className="intake-editor"><div className="ai-badge">DEMO CURATOR’S DRAFT <small>自由に編集できます</small></div><h2>作品情報を確認</h2><p>デモ学芸員の提案です。館長の言葉で仕上げてください。</p><label>作品名<input value={title} onChange={e=>setTitle(e.target.value)}/></label><label>サブタイトル<input value={subtitle} onChange={e=>setSubtitle(e.target.value)}/></label><label>作品解説<textarea rows={4} value={description} onChange={e=>setDescription(e.target.value)}/></label><label>カテゴリー<select value={category} onChange={e=>setCategory(e.target.value as Artwork['category'])}>{['動物','食べ物','日用品','自然','その他'].map(c=><option key={c}>{c}</option>)}</select></label><button className="primary save-art" disabled={!title||!subtitle||!description} onClick={()=>setStep(4)}>展示方法を選ぶ <Icon name="arrow"/></button></div>}
        {step===4&&<div className="intake-editor display-step"><small>STEP 04</small><h2>どのように展示しますか？</h2><p>作品が最も真面目に見える方法をお選びください。</p><div className="display-options">{([['frame','写真作品','厚みのある木製額縁で壁面展示'],['model','立体作品風','展示台とガラスケースで展示（デモ）']] as [DisplayType,string,string][]).map(d=><button key={d[0]} className={display===d[0]?'selected':''} onClick={()=>setDisplay(d[0])}><span className={`display-preview ${d[0]}`}><img src={image} alt=""/></span><b>{d[1]}</b><small>{d[2]}</small></button>)}</div><div className="demo-note"><b>DEMO</b><span>3Dモデル生成APIは未接続です。立体作品風では写真を使った疑似3D展示になります。</span></div>{display==='model'&&<div className="shape-choice"><b>物の形は？</b><div>{([['auto','おまかせ'],['round','丸い物','皿・果物・瓶・ケーキ'],['flat','平たい物','手袋・鍵・服・スプーン'],['plump','ふっくらした物','動物・ぬいぐるみ・食べ物']] as [string,string,string?][]).map(o=><button key={o[0]} className={shape===o[0]?'selected':''} onClick={()=>setShape(o[0] as 'auto'|'round'|'flat'|'plump')}><span>{o[1]}</span>{o[2]&&<small>{o[2]}</small>}</button>)}</div></div>}<button className="primary save-art" onClick={save}>作品を登録して展示する <Icon name="arrow"/></button></div>}
        {step===5&&<div className="registration-complete"><div className="complete-seal"><Icon name="museum" size={38}/></div><small>ACQUISITION COMPLETE</small><h2>あなたの美術館に<br/>新しい名作が加わりました！</h2><div className="complete-work"><img src={image} alt={title}/><div><span>{museum.name} 収蔵</span><b>『{title}』</b><small>館長　{museum.curator}</small></div></div><button className="primary" onClick={onVisit}>展示室を見に行く <Icon name="arrow"/></button></div>}
        <div className="demo-note intake-demo"><b>DEMO</b><span>AI鑑定と3D生成はデモ機能です。写真は外部サービスへ送信されません。</span></div>
      </section>
    </div>
  </div>
}

function Collection({artworks,select,setPage}:{artworks:Artwork[];select:(a:Artwork)=>void;setPage:(p:Page)=>void}) {
  const [category,setCategory]=useState('すべて')
  const [sort,setSort]=useState('new')
  const visible=useMemo(()=>[...artworks].filter(a=>category==='すべて'||a.category===category).sort((a,b)=>sort==='likes'?b.likes-a.likes:sort==='number'?a.id.localeCompare(b.id):(b.createdAt||'').localeCompare(a.createdAt||'')),[artworks,category,sort])
  return <div className="collection-page"><div className="page-title"><small>THE COLLECTION</small><h1>収蔵作品図鑑</h1><p>館長の審美眼によって選ばれた、どうでもいい名作たち。</p></div><div className="collection-tools"><div>{['すべて','動物','食べ物','日用品','自然','その他'].map(c=><button key={c} className={category===c?'active':''} onClick={()=>setCategory(c)}>{c}</button>)}</div><select value={sort} onChange={e=>setSort(e.target.value)} aria-label="並べ替え"><option value="new">新着順</option><option value="likes">いいね順</option><option value="number">作品番号順</option></select></div>{visible.length?<div className="art-grid large">{visible.map(a=><ArtworkCard key={a.id} artwork={a} onClick={()=>select(a)}/>)}</div>:<div className="empty-state solo"><div className="empty-frame"><span>?</span></div><h3>この分類の作品は、まだありません。</h3><button className="primary" onClick={()=>setPage('create')}>作品を登録する</button></div>}</div>
}

function ArtworkDetail({artwork,museum,onClose,onLike}:{artwork:Artwork;museum:Museum;onClose:()=>void;onLike:()=>void}) {
  const [turn,setTurn]=useState(0)
  const [speaking,setSpeaking]=useState(false)
  const playGuide=()=>{
    if (!('speechSynthesis' in window)) return
    window.speechSynthesis.cancel()
    if (speaking) { setSpeaking(false); return }
    const guide=new SpeechSynthesisUtterance(`${artwork.title}。${artwork.description}。作者、${artwork.author}。制作年、${artwork.year}。`)
    guide.lang='ja-JP';guide.rate=.88;guide.pitch=.9
    guide.onend=()=>setSpeaking(false)
    window.speechSynthesis.speak(guide);setSpeaking(true)
  }
  useEffect(()=>()=>window.speechSynthesis?.cancel(),[])
  return <div className="detail-overlay"><button className="detail-close" onClick={onClose}>← 展示室へ戻る</button><div className="detail-grid">
    <section className="detail-art"><div className={`detail-frame ${artwork.display}`} style={{transform:artwork.display==='model'?`rotateY(${turn}deg)`:undefined}}><img src={artwork.image} alt={artwork.title}/></div>{artwork.display==='model'&&<input aria-label="作品を回転" type="range" min="0" max="360" value={turn} onChange={e=>setTurn(+e.target.value)}/>}<small>{artwork.display==='model'?'スライダーで360°回転できます':'作品保護のため、フラッシュ撮影はご遠慮ください'}</small></section>
    <section className="detail-info"><div className="detail-number">{artwork.id}</div><small>WORK TITLE</small><h1>『{artwork.title}』</h1>{artwork.subtitle&&<p className="art-subtitle">— {artwork.subtitle} —</p>}<p className="description">{artwork.description}</p><div className="love-title"><Icon name="heart" size={16}/><b>{likeTitle(artwork.likes)}</b><span>{artwork.likes}いいね</span></div><dl><div><dt>作者</dt><dd>{artwork.author}</dd></div><div><dt>制作年</dt><dd>{artwork.year}</dd></div><div><dt>素材</dt><dd>{artwork.material}</dd></div><div><dt>来歴</dt><dd>{artwork.history}</dd></div><div><dt>所蔵美術館</dt><dd>{museum.name}</dd></div><div><dt>展示場所</dt><dd>第{artwork.room||1}展示室</dd></div><div><dt>カテゴリー</dt><dd>{artwork.category||'その他'}</dd></div>{artwork.exchangeHistory?.length?<div><dt>交換履歴</dt><dd>{artwork.exchangeHistory.join('／')}</dd></div>:null}</dl><div className="detail-actions"><button className={`like-btn ${artwork.liked?'liked':''}`} onClick={onLike}><Icon name="heart"/> {artwork.liked?'いいねを取り消す':'いい作品だと思う'} <b>{artwork.likes}</b></button><button className={`audio-guide ${speaking?'playing':''}`} onClick={playGuide}><span>{speaking?'■':'▶'}</span>{speaking?'音声ガイドを停止':'音声ガイドを聴く'}</button></div></section>
  </div></div>
}

type FriendArtwork = Artwork & { votes:number; voted?:boolean; comments:string[] }
type FriendMuseum = { id:string; name:string; curator:string; interior:string; accent:string; likes:number; liked?:boolean; works:FriendArtwork[] }
const friendWork = (museum:string,prefix:string,index:number,title:string,subject:string,image:string,likes:number):FriendArtwork => ({
  id:`${prefix}-${String(index+1).padStart(3,'0')}`,title,subtitle:subject,image,likes,liked:false,votes:Math.max(1,Math.floor(likes/3)),voted:false,comments:[],display:index%2?'frame':'model',author:'作者不詳',year:CURRENT_YEAR,material:`${subject}、日常の痕跡`,history:`日常の片隅で発見され、${museum}の第1展示室へ収蔵。`,owner:museum,category:index===4?'食べ物':'日用品',room:1,createdAt:new Date().toISOString(),exchangeHistory:[],
  description:`本来なら見過ごされるはずの「${subject}」を、あえて真正面から捉えた作品。役目を終えたように見えながら、鑑賞者に存在の意味を大げさなほど静かに問い続けている。`,
})
const createFriendMuseums=():FriendMuseum[]=>{
  const configs=[
    {id:'sato',name:'佐藤家の余白美術館',curator:'佐藤 健',interior:'/friend-sato-room.png',accent:'#765343',titles:[['消えゆく存在','使い切った小さな消しゴム'],['解けない関係','絡まりすぎたイヤホン'],['反抗期','曲がったスプーン'],['昨日の証拠','ぐしゃぐしゃのレシート'],['最後の生き残り','袋に残ったポップコーン']]},
    {id:'lost',name:'なくしもの記念館',curator:'ミナ',interior:'/friend-lost-room.png',accent:'#69705a',titles:[['帰る場所を忘れた鍵','用途不明の鍵'],['相方は休暇中','片方だけの手袋'],['どこの部品ですか','謎のネジ'],['操作不能な人生','用途不明のリモコン'],['脱走者','取れてしまったボタン']]},
    {id:'kitchen',name:'台所現代美術室',curator:'山田 澪',interior:'/friend-kitchen-room.png',accent:'#a76e5b',titles:[['孤独な人参','不思議な形の人参'],['朝食の絶望','焦げたトースト'],['夏の敗北','溶けたアイス'],['円になれなかったもの','いびつな目玉焼き'],['最後の抵抗','使い切りかけたケチャップ']]},
  ]
  return configs.map((m,mi)=>({...m,likes:18+mi*7,liked:false,works:m.titles.map((t,i)=>friendWork(m.name,m.id,i,t[0],t[1],`/friend-${m.id}-${i+1}.jpg`,4+i*7+mi*3))}))
}
const friendLikeTitle=(likes:number)=>likes>=50?'どうでもいい界の名作':likes>=30?'究極にどうでもいい':likes>=15?'かなりどうでもいい':likes>=5?'なかなかどうでもいい':'ちょっとどうでもいい'

function Social({myArtworks,onTrade}:{myArtworks:Artwork[];onTrade:(received:FriendArtwork,given:Artwork,fromMuseum:string)=>void}) {
  const [museums,setMuseums]=useState<FriendMuseum[]>(()=>{const fresh=createFriendMuseums();try{const stored:FriendMuseum[]|null=JSON.parse(localStorage.getItem('museum-social-v2')||'null');if(!stored)return fresh;return fresh.map(m=>{const old=stored.find(item=>item.id===m.id);if(!old)return m;return{...m,likes:old.likes,liked:old.liked,works:m.works.map(w=>{const prior=old.works?.find(item=>item.id===w.id);return prior?{...w,likes:prior.likes,liked:prior.liked,votes:prior.votes,voted:prior.voted,comments:prior.comments||[],exchangeHistory:prior.exchangeHistory||[]}:w})}})}catch{return fresh}})
  const [visitedId,setVisitedId]=useState('')
  const [selectedId,setSelectedId]=useState('')
  const [award,setAward]=useState(false)
  const [message,setMessage]=useState('')
  const [notice,setNotice]=useState('')
  const [tradeOpen,setTradeOpen]=useState(false)
  const [offeredId,setOfferedId]=useState('')
  const [tradeStatus,setTradeStatus]=useState<'idle'|'pending'>('idle')
  useEffect(()=>localStorage.setItem('museum-social-v2',JSON.stringify(museums)),[museums])
  const visited=museums.find(m=>m.id===visitedId)
  const selected=visited?.works.find(w=>w.id===selectedId)
  const updateWork=(museumId:string,workId:string,change:(work:FriendArtwork)=>FriendArtwork)=>setMuseums(all=>all.map(m=>m.id===museumId?{...m,works:m.works.map(w=>w.id===workId?change(w):w)}:m))
  const toggleWorkLike=()=>{if(!visited||!selected)return;updateWork(visited.id,selected.id,w=>({...w,liked:!w.liked,likes:Math.max(0,w.likes+(w.liked?-1:1))}))}
  const playFriendGuide=()=>{if(!selected||!('speechSynthesis'in window))return;window.speechSynthesis.cancel();const speech=new SpeechSynthesisUtterance(`${selected.title}。${selected.description}`);speech.lang='ja-JP';speech.rate=.88;window.speechSynthesis.speak(speech)}
  const approveTrade=()=>{if(!visited||!selected)return;const mine=myArtworks.find(a=>a.id===offeredId);if(!mine)return;onTrade(selected,mine,visited.name);setMuseums(all=>all.map(m=>m.id===visited.id?{...m,works:[...m.works.filter(w=>w.id!==selected.id),{...mine,id:`${visited.id}-trade-${Date.now()}`,owner:visited.name,exchangeHistory:[...(mine.exchangeHistory||[]),`${formatJapaneseDate(todayString())}：交換により${visited.name}へ移籍`],votes:0,comments:[]} as FriendArtwork]}:m));setTradeOpen(false);setSelectedId('');setTradeStatus('idle');setNotice('双方の承認により交換が成立しました。コレクションと所蔵情報を更新しました。')}
  const ranking=useMemo(()=>museums.flatMap(m=>m.works.map(w=>({...w,museumName:m.name,museumId:m.id}))).sort((a,b)=>b.votes-a.votes),[museums])
  if(award)return <div className="award-page"><button className="text-back" onClick={()=>setAward(false)}>← 交流画面へ戻る</button><div className="award-heading"><small>SPECIAL EXHIBITION</small><h1>どうでもいい芸術大賞</h1><p>みんなの一票で、今月もっとも愛されたくだらなさが決まります。</p></div><div className="award-ranking">{ranking.map((w,i)=><article key={w.id}><b className="rank-number">{i+1}</b><img src={w.image} alt={w.title}/><div><small>{w.museumName}</small><h2>『{w.title}』</h2><p>{w.author}</p></div><button className={w.voted?'voted':''} onClick={()=>{if(w.voted)return;updateWork(w.museumId,w.id,item=>({...item,voted:true,votes:item.votes+1}))}}>{w.voted?'投票済み':'この作品に投票'}<b>{w.votes}票</b></button></article>)}</div><div className="demo-note wide"><b>DEMO</b><span>投票結果はこの端末のローカルデータとして保存されます。</span></div></div>
  if(visited)return <div className="friend-museum-page"><div className="friend-room-hero" style={{backgroundImage:`linear-gradient(90deg,${visited.accent}dd,transparent 65%),url(${visited.interior})`}}><button className="text-back light" onClick={()=>setVisitedId('')}>← 交流画面へ戻る</button><div className="friend-room-sign"><small>ROOM 01</small><h1>{visited.name}</h1><p>館長　{visited.curator}　・　{visited.works.length}作品</p><button className={visited.liked?'liked':''} onClick={()=>setMuseums(all=>all.map(m=>m.id===visited.id?{...m,liked:!m.liked,likes:Math.max(0,m.likes+(m.liked?-1:1))}:m))}><Icon name="heart"/>{visited.liked?'美術館へのいいねを取り消す':'この美術館にいいね'}　{visited.likes}</button></div><div className="friend-room-hotspots">{visited.works.map((w,i)=><button key={w.id} className={w.display} onClick={()=>setSelectedId(w.id)}><span><img src={w.image} alt={w.title}/></span><b>{i+1}</b><small>『{w.title}』</small></button>)}</div></div><div className="friend-exhibits">{visited.works.map((w,i)=><button key={w.id} className={`friend-exhibit ${w.display}`} onClick={()=>setSelectedId(w.id)}><div><img src={w.image} alt={w.title}/></div><small>{w.id}</small><b>『{w.title}』</b><span>{w.likes}いいね</span></button>)}</div><div className="demo-note wide"><b>DEMO MUSEUM</b><span>オンライン認証は未接続です。この美術館と交流データは端末内のデモです。</span></div>
    {selected&&<div className="friend-detail-backdrop"><div className="friend-detail"><button className="modal-x" onClick={()=>{setSelectedId('');setTradeOpen(false)}}>×</button><div className="friend-detail-image"><div className={selected.display}><img src={selected.image} alt={selected.title}/></div></div><div className="friend-detail-copy"><small>{selected.id}　・　{visited.name}</small><h1>『{selected.title}』</h1><p className="art-subtitle">— {selected.subtitle} —</p><p className="description">{selected.description}</p><div className="love-title"><Icon name="heart" size={16}/><b>{friendLikeTitle(selected.likes)}</b><span>{selected.likes}いいね</span></div><dl><div><dt>作者</dt><dd>{selected.author}</dd></div><div><dt>制作年</dt><dd>{selected.year}</dd></div><div><dt>素材</dt><dd>{selected.material}</dd></div><div><dt>来歴</dt><dd>{selected.history}</dd></div><div><dt>現在の所蔵館</dt><dd>{selected.owner}</dd></div>{selected.exchangeHistory?.length?<div><dt>交換履歴</dt><dd>{selected.exchangeHistory.join('／')}</dd></div>:null}</dl><div className="friend-detail-actions"><button className={selected.liked?'liked':''} onClick={toggleWorkLike}><Icon name="heart"/>{selected.liked?'いいねを取り消す':'いいね'} {selected.likes}</button><button onClick={playFriendGuide}>▶ 音声ガイド</button><button onClick={()=>setTradeOpen(true)}><Icon name="ticket"/> 交換を申し込む</button></div><div className="friend-comment"><input value={message} onChange={e=>setMessage(e.target.value)} placeholder="作品への感想"/><button onClick={()=>{if(message){updateWork(visited.id,selected.id,w=>({...w,comments:[...w.comments,message]}));setMessage('');setNotice('感想を送りました。')}}}>感想を送る</button><small>{selected.comments.length}件の感想</small></div></div></div>{tradeOpen&&<div className="trade-panel"><h2>作品交換を申し込む</h2><p>『{selected.title}』と交換する自分の作品を選んでください。</p><select value={offeredId} onChange={e=>setOfferedId(e.target.value)}><option value="">作品を選択</option>{myArtworks.map(a=><option key={a.id} value={a.id}>{a.id}『{a.title}』</option>)}</select>{tradeStatus==='idle'?<button className="primary" disabled={!offeredId} onClick={()=>setTradeStatus('pending')}>交換内容を確認して申請</button>:<div className="trade-confirm"><b>相手館長の回答をシミュレーション</b><button onClick={approveTrade}>承認する</button><button onClick={()=>{setTradeStatus('idle');setTradeOpen(false);setNotice('交換申請は拒否されました。')}}>拒否する</button></div>}</div>}</div>}
    {notice&&<div className="toast" onClick={()=>setNotice('')}>{notice}<small>閉じる</small></div>}</div>
  return <div className="social-page"><div className="page-title"><small>MUSEUM NETWORK</small><h1>友達の美術館</h1><p>館長ごとに異なる展示室と、どうでもいい名作を訪ねてみましょう。</p></div><button className="art-award" onClick={()=>setAward(true)}><div><small>MONTHLY EXHIBITION</small><h2>どうでもいい芸術大賞</h2><p>友達みんなに愛された、今月もっとも見過ごせないくだらなさ。</p></div><div><b>現在の第1位</b><span>『{ranking[0].title}』</span><small>{ranking[0].owner}　{ranking[0].votes}票</small></div></button><div className="friend-grid">{museums.map(m=><article className="friend-card" key={m.id}><div className="friend-image real" style={{backgroundImage:`linear-gradient(0deg,#2c1d18aa,transparent 58%),url(${m.interior})`}}><span>{m.works.length} WORKS</span><b>代表作品　『{m.works[0].title}』</b></div><div className="friend-copy"><small>館長　{m.curator}</small><h2>{m.name}</h2><p>代表作品：『{m.works[0].title}』</p><div><b>{m.works.length}</b> 収蔵作品　♡ {m.likes}<button onClick={()=>setVisitedId(m.id)}>美術館を訪問する <Icon name="arrow" size={17}/></button></div></div></article>)}</div><div className="demo-note wide"><b>DEMO</b><span>オンライン認証・データベースは未接続です。3館と交流データはローカルストレージで管理されます。</span></div></div>
}

export default function App() {
  const saved=useMemo(()=>{try{return JSON.parse(localStorage.getItem('museum-app-v1')||'null')}catch{return null}},[])
  const initialArtworks=useMemo(()=>{
    const existing:Artwork[]=saved?.artworks||[]
    const seedIds=new Set(seedArtworks.map(a=>a.id))
    return [...seedArtworks,...existing.filter(a=>!seedIds.has(a.id))].map((a,i)=>enrichArtwork({...a,room:Math.floor(i/10)+1},i))
  },[saved])
  const [stage,setStage]=useState<'welcome'|'setup'|'app'>(saved?.museum?'app':'welcome')
  const [museum,setMuseum]=useState<Museum>(saved?.museum?{...saved.museum,openedAt:saved.museum.openedAt||todayString()}:{name:'',curator:'',openedAt:todayString()})
  const [artworks,setArtworks]=useState<Artwork[]>(initialArtworks)
  const [page,setPage]=useState<Page>('home')
  const [selected,setSelected]=useState<Artwork|null>(null)
  const [unlockNotice,setUnlockNotice]=useState('')
  useEffect(()=>{
    let active=true
    Promise.all(artworks.map(async artwork=>{
      const key=artwork.imageKey||(artwork.image.startsWith('idb:')?artwork.image.slice(4):'')
      if(!key||artwork.image.startsWith('blob:'))return artwork
      try{const blob=await readImage(key);return blob?{...artwork,image:URL.createObjectURL(blob),imageKey:key}:artwork}catch{return artwork}
    })).then(hydrated=>{if(active&&hydrated.some((a,i)=>a.image!==artworks[i].image))setArtworks(hydrated)})
    return()=>{active=false}
  },[])
  useEffect(()=>{if(museum.name){const metadata=artworks.map(a=>({...a,image:a.imageKey?`idb:${a.imageKey}`:a.image}));localStorage.setItem('museum-app-v1',JSON.stringify({museum,artworks:metadata}))}},[museum,artworks])
  const open=(m:Museum)=>{setMuseum({...m,openedAt:m.openedAt||todayString()});setStage('app');setPage('home')}
  const saveArt=(a:Artwork)=>setArtworks(v=>{const number=v.length+1;const next=enrichArtwork({...a,id:`No.${String(number).padStart(3,'0')}`,room:Math.floor((number-1)/10)+1,createdAt:new Date().toISOString()},number-1);if(number%10===0)setUnlockNotice('館長、おめでとうございます。新しい展示室が開放されました！');return[...v,next]})
  const like=()=>{if(!selected)return;const delta=selected.liked?-1:1;const updated={...selected,liked:!selected.liked,likes:Math.max(0,selected.likes+delta)};setArtworks(v=>v.map(a=>a.id===selected.id?updated:a));setSelected(updated)}
  const tradeArtwork=(received:FriendArtwork,given:Artwork,fromMuseum:string)=>setArtworks(current=>{const remaining=current.filter(a=>a.id!==given.id);const history=`${formatJapaneseDate(todayString())}：${fromMuseum}との交換により収蔵`;return[...remaining,enrichArtwork({...received,id:`TR-${Date.now()}`,owner:museum.name,room:given.room||1,createdAt:new Date().toISOString(),exchangeHistory:[...(received.exchangeHistory||[]),history]},remaining.length)]})
  if(stage==='welcome')return <Onboarding onStart={()=>setStage('setup')}/>
  if(stage==='setup')return <Setup onOpen={open}/>
  return <Shell page={page} setPage={setPage} museum={museum}>
    {page==='home'&&<Home museum={museum} artworks={artworks} setPage={setPage} select={setSelected}/>}
    {page==='museum'&&<MuseumRoom museum={museum} artworks={artworks} select={setSelected}/>}
    {page==='create'&&<CreateArtwork museum={museum} onSave={saveArt} onVisit={()=>setPage('museum')}/>}
    {page==='collection'&&<Collection artworks={artworks} select={setSelected} setPage={setPage}/>}
    {page==='social'&&<Social myArtworks={artworks} onTrade={tradeArtwork}/>}
    {selected&&<ArtworkDetail artwork={selected} museum={museum} onClose={()=>setSelected(null)} onLike={like}/>}
    {unlockNotice&&<div className="room-unlock-notice"><Icon name="museum" size={30}/><div><small>NEW ROOM UNLOCKED</small><b>{unlockNotice}</b></div><button onClick={()=>setUnlockNotice('')}>×</button></div>}
  </Shell>
}
