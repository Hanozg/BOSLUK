import type { ActivityCard, ExercisePoseKey, WorkoutMove } from '../types/bosluk';

const SPORT_COVER = '/src/assets/images/sport_editorial_cover_1797772710451.jpg';

const MOVE_LIBRARY: Record<string, WorkoutMove> = {
  arm_circle: {
    name: 'Kol Dairesi (Isınma)',
    repsOrTime: '45 sn',
    seconds: 45,
    restSeconds: 10,
    pose: 'arm_circle',
    cue: 'Omuzlarını aşağıda tut, kollarını önce öne sonra geriye geniş daireler çizerek döndür.',
    targetMuscle: 'Omuz & Üst Sırt',
  },
  jumping_jack: {
    name: 'Jumping Jacks',
    repsOrTime: '45 sn',
    seconds: 45,
    restSeconds: 15,
    pose: 'jumping_jack',
    cue: 'Ayaklarını yana açarken kollarını baş üstünde birleştir, yumuşak iniş yap.',
    targetMuscle: 'Tüm Vücut · Kardiyo',
  },
  mountain_climber: {
    name: 'Mountain Climbers',
    repsOrTime: '40 sn',
    seconds: 40,
    restSeconds: 15,
    pose: 'mountain_climber',
    cue: 'Şınav pozisyonunda kalçayı sabit tut, dizlerini sırayla hızlıca göğsüne çek.',
    targetMuscle: 'Core & Omuz',
  },
  squat: {
    name: 'Vücut Ağırlığı Squat',
    repsOrTime: '15 tekrar',
    seconds: 45,
    restSeconds: 15,
    pose: 'squat',
    cue: 'Göğsünü dik tut, kalçayı geriye iterek sandalyeye oturur gibi çömel.',
    targetMuscle: 'Bacak & Kalça',
  },
  squat_jump: {
    name: 'Squat Jump',
    repsOrTime: '35 sn',
    seconds: 35,
    restSeconds: 20,
    pose: 'squat_jump',
    cue: 'Derin çömelmeden patlayıcı şekilde zıpla, dizleri bükerek sessizce in.',
    targetMuscle: 'Bacak Gücü · Kardiyo',
  },
  high_knees: {
    name: 'High Knees (Diz Çekme)',
    repsOrTime: '40 sn',
    seconds: 40,
    restSeconds: 15,
    pose: 'high_knees',
    cue: 'Olduğun yerde tempolu koşar gibi dizlerini kalça hizasına kadar çek.',
    targetMuscle: 'Kardiyo & Kalça',
  },
  step_touch: {
    name: 'Tempolu Step Touch',
    repsOrTime: '50 sn',
    seconds: 50,
    restSeconds: 10,
    pose: 'step_touch',
    cue: 'Zıplamadan sağa ve sola hızlı adım atıp kollarını öne ritmik salla.',
    targetMuscle: 'Düşük Etkili Kardiyo',
  },
  lunge: {
    name: 'Geri Adım Lunge',
    repsOrTime: 'Her bacak 10 tekrar',
    seconds: 50,
    restSeconds: 15,
    pose: 'lunge',
    cue: 'Bir ayağını geriye at, arka dizini yere yaklaştırırken gövdeni dik tut.',
    targetMuscle: 'Ön Bacak & Kalça',
  },
  burpee: {
    name: 'Modifiye Burpee',
    repsOrTime: '8-10 tekrar',
    seconds: 45,
    restSeconds: 20,
    pose: 'burpee',
    cue: 'Çömel, ellerini yere koyup plank pozisyonuna geç, geri topla ve dikil/zıpla.',
    targetMuscle: 'Tüm Vücut · Kondisyon',
  },
  plank_walkout: {
    name: 'Plank Walkout',
    repsOrTime: '8 tekrar',
    seconds: 45,
    restSeconds: 15,
    pose: 'plank_walkout',
    cue: 'Öne eğilip ellerinle plank pozisyonuna yürü, bir saniye bekle ve geri dön.',
    targetMuscle: 'Core, Omuz & Arka Bacak',
  },
  push_up: {
    name: 'Şınav (Düz veya Dizde)',
    repsOrTime: '10-12 tekrar',
    seconds: 45,
    restSeconds: 15,
    pose: 'push_up',
    cue: 'Dirseklerini gövdeye 45° yaklaştır, belini çukurlaştırmadan göğsünü yere yaklaştır.',
    targetMuscle: 'Göğüs, Kol & Omuz',
  },
  plank: {
    name: 'Ön Plank',
    repsOrTime: '45 sn',
    seconds: 45,
    restSeconds: 15,
    pose: 'plank',
    cue: 'Baş, sırt ve topuklar tek çizgide olsun. Karnını sıkı tut ve nefesini tutma.',
    targetMuscle: 'Merkez Bölge (Core)',
  },
  side_plank: {
    name: 'Yan Plank',
    repsOrTime: 'Her taraf 30 sn',
    seconds: 60,
    restSeconds: 15,
    pose: 'side_plank',
    cue: 'Dirseğini omzunun tam altına al, kalçanı yukarı kaldırıp yan karnı aktif tut.',
    targetMuscle: 'Yan Karın (Oblik)',
  },
  glute_bridge: {
    name: 'Glute Bridge (Köprü)',
    repsOrTime: '15 tekrar',
    seconds: 45,
    restSeconds: 15,
    pose: 'glute_bridge',
    cue: 'Sırtüstü uzan, topuklarından güç alarak kalçanı yukarı kaldırıp tepe noktada sık.',
    targetMuscle: 'Kalça & Arka Bacak',
  },
  dead_bug: {
    name: 'Dead Bug',
    repsOrTime: '12 yavaş tekrar',
    seconds: 45,
    restSeconds: 15,
    pose: 'dead_bug',
    cue: 'Bel boşluğunu yere bastır, ters kol ve bacağını yavaşça yere paralel uzat.',
    targetMuscle: 'Derin Karın & Bel',
  },
  bicycle_crunch: {
    name: 'Bisiklet Mekik',
    repsOrTime: '40 sn',
    seconds: 40,
    restSeconds: 15,
    pose: 'bicycle_crunch',
    cue: 'Boynunu çekmeden dirseğini ters dize yaklaştır, hareketi kontrollü yap.',
    targetMuscle: 'Üst & Yan Karın',
  },
  russian_twist: {
    name: 'Russian Twist',
    repsOrTime: '40 sn',
    seconds: 40,
    restSeconds: 15,
    pose: 'russian_twist',
    cue: 'Gövdeni hafif geriye yatır, sırtı yuvarlamadan sağa ve sola kontrollü dön.',
    targetMuscle: 'Oblik & Core',
  },
  superman: {
    name: 'Superman (Sırt Kaldırma)',
    repsOrTime: '12 tekrar',
    seconds: 40,
    restSeconds: 15,
    pose: 'superman',
    cue: 'Yüzüstü uzan, kollarını ve bacaklarını aynı anda hafifçe yerden kaldırıp 2 sn tut.',
    targetMuscle: 'Bel & Sırt Kasları',
  },
  bird_dog: {
    name: 'Bird-Dog (Denge)',
    repsOrTime: 'Her taraf 10 tekrar',
    seconds: 50,
    restSeconds: 10,
    pose: 'bird_dog',
    cue: 'Dört ayak üzerinde ters kol ve bacağını uzat, kalçanı döndürmeden denge kur.',
    targetMuscle: 'Omurga & Denge',
  },
  wall_sit: {
    name: 'Duvar Oturuşu (Wall Sit)',
    repsOrTime: '45 sn',
    seconds: 45,
    restSeconds: 20,
    pose: 'wall_sit',
    cue: 'Sırtını duvara yasla, dizlerin 90° bükülü kalacak şekilde sabit dur.',
    targetMuscle: 'Ön Bacak Dayanıklılık',
  },
  calf_raise: {
    name: 'Parmak Ucu Yükselme',
    repsOrTime: '20 tekrar',
    seconds: 40,
    restSeconds: 10,
    pose: 'calf_raise',
    cue: 'Ayak parmak uçlarında yavaşça yüksel, tepede 1 saniye bekle ve kontrollü in.',
    targetMuscle: 'Baldır & Bilek',
  },
  cat_cow: {
    name: 'Kedi–İnek Pozu',
    repsOrTime: '10 yavaş nefes',
    seconds: 50,
    restSeconds: 5,
    pose: 'cat_cow',
    cue: 'Nefes alırken belini yumuşatıp başını kaldır, verirken sırtını kedi gibi kabart.',
    targetMuscle: 'Omurga Mobilitesi',
  },
  child_pose: {
    name: 'Çocuk Pozu (Child’s Pose)',
    repsOrTime: '60 sn',
    seconds: 60,
    restSeconds: 5,
    pose: 'child_pose',
    cue: 'Kalçanı topuklarına yasla, kollarını öne uzatıp alnını yere doğru gevşet.',
    targetMuscle: 'Bel, Sırt & Nefes',
  },
  downward_dog: {
    name: 'Aşağı Bakan Köpek',
    repsOrTime: '45 sn',
    seconds: 45,
    restSeconds: 10,
    pose: 'downward_dog',
    cue: 'Kalçanı tavana doğru it, sırtını uzun tut ve topuklarını yere yaklaştırmaya çalış.',
    targetMuscle: 'Arka Bacak & Omuz',
  },
  cobra_stretch: {
    name: 'Kobra Esnemesi',
    repsOrTime: '40 sn',
    seconds: 40,
    restSeconds: 10,
    pose: 'cobra_stretch',
    cue: 'Kalçanı yerde bırakıp göğsünü nazikçe öne ve yukarı aç, omuzlarını kulaklardan uzak tut.',
    targetMuscle: 'Karın & Ön Gövde',
  },
  hamstring_stretch: {
    name: 'Arka Bacak Esnetme',
    repsOrTime: 'Her bacak 40 sn',
    seconds: 80,
    restSeconds: 5,
    pose: 'hamstring_stretch',
    cue: 'Sırtını kamburlaştırmadan kalçadan öne doğru nazikçe eğil, hafif gerilim yeterli.',
    targetMuscle: 'Arka Bacak (Hamstring)',
  },
  quad_stretch: {
    name: 'Ön Bacak Esnetme',
    repsOrTime: 'Her bacak 35 sn',
    seconds: 70,
    restSeconds: 5,
    pose: 'quad_stretch',
    cue: 'Bir ayağını elinle kalçana yaklaştır, dizlerini birbirine paralel tut.',
    targetMuscle: 'Ön Bacak (Kuadriseps)',
  },
  shoulder_stretch: {
    name: 'Göğüs & Omuz Açma',
    repsOrTime: 'Her yön 30 sn',
    seconds: 60,
    restSeconds: 5,
    pose: 'shoulder_stretch',
    cue: 'Bir kolunu göğüs önünden diğer yana geçirip nazikçe kendine çek, boynunu serbest bırak.',
    targetMuscle: 'Omuz & Üst Sırt',
  },
  spinal_twist: {
    name: 'Sırtüstü Bel Çevirme',
    repsOrTime: 'Her yön 40 sn',
    seconds: 80,
    restSeconds: 5,
    pose: 'spinal_twist',
    cue: 'Omuzlarını yerde tutarak dizlerini bir yana yatır, bakışını ters yöne çevir.',
    targetMuscle: 'Bel & Omurga',
  },
  knee_hug: {
    name: 'Dizi Göğse Çekme',
    repsOrTime: '45 sn',
    seconds: 45,
    restSeconds: 5,
    pose: 'knee_hug',
    cue: 'Sırtüstü uzanıp iki dizini göğsüne sar, belini hafifçe sağa sola yuvarla.',
    targetMuscle: 'Bel & Kalça Rahatlatma',
  },
};

function makeWorkoutSteps(moves: WorkoutMove[], rounds: number): string[] {
  return moves.map(
    (m) => `${m.name} — ${m.repsOrTime} (${rounds} turda tekrarlanır). ${m.cue}`
  );
}

export const WORKOUT_CATALOG: Record<string, ActivityCard[]> = {
  Kardiyo: [
    {
      id: 'sp_kr1',
      category: 'Spor',
      subCategory: 'Kardiyo',
      title: '20 Dakikalık Evde HIIT Antrenmanı',
      duration: '15-30 Dakika',
      summary: 'Ekipmansız, yüksek yoğunluklu yağ yakıcı ve nabız yükseltici interval tarif.',
      backSummary:
        'Sadece vücut ağırlığınla metabolizmayı canlandıran 4 turluk dinamik akış. Her hareketi tempolu uygula, aradaki 15 saniyede burnundan derin nefes al.',
      poster: SPORT_COVER,
      posterFit: 'cover',
      workoutDifficulty: 'Orta',
      workoutRounds: 4,
      workoutCalories: '~220 kcal',
      workoutMoves: [
        MOVE_LIBRARY.arm_circle,
        MOVE_LIBRARY.jumping_jack,
        MOVE_LIBRARY.mountain_climber,
        MOVE_LIBRARY.squat_jump,
        MOVE_LIBRARY.high_knees,
      ],
      steps: makeWorkoutSteps(
        [
          MOVE_LIBRARY.arm_circle,
          MOVE_LIBRARY.jumping_jack,
          MOVE_LIBRARY.mountain_climber,
          MOVE_LIBRARY.squat_jump,
          MOVE_LIBRARY.high_knees,
        ],
        4
      ),
      timerSeconds: 1200,
      metaNote: 'Ekipmansız · 5 Hareket · 4 Tur',
      webSourceLabel: 'Antrenman Tarifi',
      source: 'curated',
    },
    {
      id: 'sp_kr2',
      category: 'Spor',
      subCategory: 'Kardiyo',
      title: '12 Dakikalık Sessiz Apartman Kardiyosu',
      duration: '15-30 Dakika',
      summary: 'Zıplamasız, eklem dostu ve komşuları rahatsız etmeyen tempolu seri.',
      backSummary:
        'Zıplama içermeyen ama nabzı ideal yağ yakım bölgesinde tutan 3 turluk akıcı antrenman tarifi. Gece veya erken saatlerde rahatlıkla yapabilirsin.',
      poster: SPORT_COVER,
      posterFit: 'cover',
      workoutDifficulty: 'Başlangıç',
      workoutRounds: 3,
      workoutCalories: '~120 kcal',
      workoutMoves: [
        MOVE_LIBRARY.step_touch,
        MOVE_LIBRARY.squat,
        MOVE_LIBRARY.plank_walkout,
        MOVE_LIBRARY.lunge,
      ],
      steps: makeWorkoutSteps(
        [
          MOVE_LIBRARY.step_touch,
          MOVE_LIBRARY.squat,
          MOVE_LIBRARY.plank_walkout,
          MOVE_LIBRARY.lunge,
        ],
        3
      ),
      timerSeconds: 720,
      metaNote: 'Zıplamasız · 4 Hareket · 3 Tur',
      webSourceLabel: 'Antrenman Tarifi',
      source: 'curated',
    },
    {
      id: 'sp_kr3',
      category: 'Spor',
      subCategory: 'Kardiyo',
      title: 'Sabah Enerjisi: 10 Dakika Hızlı Açılış',
      duration: '15-30 Dakika',
      summary: 'Kahve beklemeden kan dolaşımını hızlandıran kısa ve neşeli sabah serisi.',
      backSummary:
        'Uykuyu açmak ve güne zinde başlamak için eklemleri ısıtan, nefes açan 2 turluk pratik sabah antrenman tarifi.',
      poster: SPORT_COVER,
      posterFit: 'cover',
      workoutDifficulty: 'Başlangıç',
      workoutRounds: 2,
      workoutCalories: '~95 kcal',
      workoutMoves: [
        MOVE_LIBRARY.arm_circle,
        MOVE_LIBRARY.jumping_jack,
        MOVE_LIBRARY.squat,
        MOVE_LIBRARY.high_knees,
        MOVE_LIBRARY.calf_raise,
      ],
      steps: makeWorkoutSteps(
        [
          MOVE_LIBRARY.arm_circle,
          MOVE_LIBRARY.jumping_jack,
          MOVE_LIBRARY.squat,
          MOVE_LIBRARY.high_knees,
          MOVE_LIBRARY.calf_raise,
        ],
        2
      ),
      timerSeconds: 600,
      metaNote: 'Sabah Rutini · 5 Hareket · 2 Tur',
      webSourceLabel: 'Antrenman Tarifi',
      source: 'curated',
    },
    {
      id: 'sp_kr4',
      category: 'Spor',
      subCategory: 'Kardiyo',
      title: '30 Dakika Dayanıklılık & Yağ Yakım Serisi',
      duration: '30-45 Dakika',
      summary: 'Alt ve üst vücudu birlikte çalıştıran tempolu, yüksek eforlu kondisyon programı.',
      backSummary:
        'Burpee, mountain climber ve squat kombinasyonuyla kalp-damar dayanıklılığını artıran 4 turluk kapsamlı evde kardiyo tarifi.',
      poster: SPORT_COVER,
      posterFit: 'cover',
      workoutDifficulty: 'İleri',
      workoutRounds: 4,
      workoutCalories: '~310 kcal',
      workoutMoves: [
        MOVE_LIBRARY.jumping_jack,
        MOVE_LIBRARY.burpee,
        MOVE_LIBRARY.mountain_climber,
        MOVE_LIBRARY.squat_jump,
        MOVE_LIBRARY.lunge,
        MOVE_LIBRARY.plank,
      ],
      steps: makeWorkoutSteps(
        [
          MOVE_LIBRARY.jumping_jack,
          MOVE_LIBRARY.burpee,
          MOVE_LIBRARY.mountain_climber,
          MOVE_LIBRARY.squat_jump,
          MOVE_LIBRARY.lunge,
          MOVE_LIBRARY.plank,
        ],
        4
      ),
      timerSeconds: 1800,
      metaNote: 'Yüksek Tempo · 6 Hareket · 4 Tur',
      webSourceLabel: 'Antrenman Tarifi',
      source: 'curated',
    },
  ],
  Esneme: [
    {
      id: 'sp_es1',
      category: 'Spor',
      subCategory: 'Esneme',
      title: 'Gün Sonu Tüm Vücut Esnetme Rutini',
      duration: '15-30 Dakika',
      summary: 'Masa başı gerginliğini çözen ve omurgayı nazikçe rahatlatan akşam akışı.',
      backSummary:
        'Derin burun nefesleri eşliğinde her pozda sakin kalıp boyun, omuz, bel ve arka bacak kaslarındaki gerginliği bırak.',
      poster: SPORT_COVER,
      posterFit: 'cover',
      workoutDifficulty: 'Başlangıç',
      workoutRounds: 1,
      workoutCalories: '~55 kcal',
      workoutMoves: [
        MOVE_LIBRARY.cat_cow,
        MOVE_LIBRARY.child_pose,
        MOVE_LIBRARY.hamstring_stretch,
        MOVE_LIBRARY.spinal_twist,
        MOVE_LIBRARY.knee_hug,
      ],
      steps: makeWorkoutSteps(
        [
          MOVE_LIBRARY.cat_cow,
          MOVE_LIBRARY.child_pose,
          MOVE_LIBRARY.hamstring_stretch,
          MOVE_LIBRARY.spinal_twist,
          MOVE_LIBRARY.knee_hug,
        ],
        1
      ),
      timerSeconds: 900,
      metaNote: 'Rahatlatıcı · 5 Hareket · Nefes Odaklı',
      webSourceLabel: 'Esneme Tarifi',
      source: 'curated',
    },
    {
      id: 'sp_es2',
      category: 'Spor',
      subCategory: 'Esneme',
      title: 'Masa Başı Boyun, Omuz & Bel Molası',
      duration: '15-30 Dakika',
      summary: 'Bilgisayar başında uzun oturmaktan sertleşen üst gövdeyi 10 dakikada aç.',
      backSummary:
        'Ekran karşısında öne düşen omuzları ve sıkışan bel omurlarını hızla rahatlatmak için hazırlanan kısa ofis/ev esneme tarifi.',
      poster: SPORT_COVER,
      posterFit: 'cover',
      workoutDifficulty: 'Başlangıç',
      workoutRounds: 2,
      workoutCalories: '~40 kcal',
      workoutMoves: [
        MOVE_LIBRARY.arm_circle,
        MOVE_LIBRARY.shoulder_stretch,
        MOVE_LIBRARY.cat_cow,
        MOVE_LIBRARY.cobra_stretch,
        MOVE_LIBRARY.child_pose,
      ],
      steps: makeWorkoutSteps(
        [
          MOVE_LIBRARY.arm_circle,
          MOVE_LIBRARY.shoulder_stretch,
          MOVE_LIBRARY.cat_cow,
          MOVE_LIBRARY.cobra_stretch,
          MOVE_LIBRARY.child_pose,
        ],
        2
      ),
      timerSeconds: 600,
      metaNote: 'Duruş & Ofis · 5 Hareket · 2 Tur',
      webSourceLabel: 'Esneme Tarifi',
      source: 'curated',
    },
    {
      id: 'sp_es3',
      category: 'Spor',
      subCategory: 'Esneme',
      title: 'Koşu & Antrenman Sonrası Soğuma',
      duration: '15-30 Dakika',
      summary: 'Nabzı yavaşça düşürüp bacak kaslarındaki sertliği önleyen toparlanma akışı.',
      backSummary:
        'Bacak ve kalça kaslarını uzatırken bel bölgesini gevşeten, ertesi günkü kas ağrılarını azaltan ideal soğuma programı.',
      poster: SPORT_COVER,
      posterFit: 'cover',
      workoutDifficulty: 'Başlangıç',
      workoutRounds: 1,
      workoutCalories: '~50 kcal',
      workoutMoves: [
        MOVE_LIBRARY.downward_dog,
        MOVE_LIBRARY.hamstring_stretch,
        MOVE_LIBRARY.quad_stretch,
        MOVE_LIBRARY.spinal_twist,
        MOVE_LIBRARY.child_pose,
      ],
      steps: makeWorkoutSteps(
        [
          MOVE_LIBRARY.downward_dog,
          MOVE_LIBRARY.hamstring_stretch,
          MOVE_LIBRARY.quad_stretch,
          MOVE_LIBRARY.spinal_twist,
          MOVE_LIBRARY.child_pose,
        ],
        1
      ),
      timerSeconds: 660,
      metaNote: 'Toparlanma · 5 Hareket · Yumuşak Akış',
      webSourceLabel: 'Esneme Tarifi',
      source: 'curated',
    },
    {
      id: 'sp_es4',
      category: 'Spor',
      subCategory: 'Esneme',
      title: 'Uyku Öncesi Yumuşak Gevşeme Akışı',
      duration: '15-30 Dakika',
      summary: 'Günün yorgunluğunu bırakıp uykuya geçişi kolaylaştıran sakin mat rutini.',
      backSummary:
        'Işıkları loşlaştırıp her harekette 4 saniye burundan nefes al, 6 saniye ağızdan ver. Zihin ve kaslar birlikte yavaşlasın.',
      poster: SPORT_COVER,
      posterFit: 'cover',
      workoutDifficulty: 'Başlangıç',
      workoutRounds: 1,
      workoutCalories: '~35 kcal',
      workoutMoves: [
        MOVE_LIBRARY.cat_cow,
        MOVE_LIBRARY.child_pose,
        MOVE_LIBRARY.knee_hug,
        MOVE_LIBRARY.spinal_twist,
      ],
      steps: makeWorkoutSteps(
        [
          MOVE_LIBRARY.cat_cow,
          MOVE_LIBRARY.child_pose,
          MOVE_LIBRARY.knee_hug,
          MOVE_LIBRARY.spinal_twist,
        ],
        1
      ),
      timerSeconds: 600,
      metaNote: 'Uyku Öncesi · 4 Hareket · Sakin',
      webSourceLabel: 'Esneme Tarifi',
      source: 'curated',
    },
  ],
  'Güç & Core': [
    {
      id: 'sp_gc1',
      category: 'Spor',
      subCategory: 'Güç & Core',
      title: '15 Dakikalık Çelik Core (Karın & Bel) Serisi',
      duration: '15-30 Dakika',
      summary: 'Duruşu güçlendiren ve omurgayı destekleyen dengeli merkez bölge çalışması.',
      backSummary:
        'Sadece karın kaslarına değil, sırt ve kalça stabilitesine de odaklanan kontrollü 3 turluk güç tarifi.',
      poster: SPORT_COVER,
      posterFit: 'cover',
      workoutDifficulty: 'Orta',
      workoutRounds: 3,
      workoutCalories: '~145 kcal',
      workoutMoves: [
        MOVE_LIBRARY.plank,
        MOVE_LIBRARY.dead_bug,
        MOVE_LIBRARY.glute_bridge,
        MOVE_LIBRARY.side_plank,
      ],
      steps: makeWorkoutSteps(
        [
          MOVE_LIBRARY.plank,
          MOVE_LIBRARY.dead_bug,
          MOVE_LIBRARY.glute_bridge,
          MOVE_LIBRARY.side_plank,
        ],
        3
      ),
      timerSeconds: 900,
      metaNote: 'Core & Duruş · 4 Hareket · 3 Tur',
      webSourceLabel: 'Antrenman Tarifi',
      source: 'curated',
    },
    {
      id: 'sp_gc2',
      category: 'Spor',
      subCategory: 'Güç & Core',
      title: 'Evde Tüm Vücut Güç Temelleri',
      duration: '30-45 Dakika',
      summary: 'Ekipmansız şınav, squat, lunge ve köprü ile dengeli kas kuvveti geliştirme.',
      backSummary:
        'Temel insan hareket kalıplarını (itme, çömelme, denge, core) tek programda birleştiren 3 turluk klasik kuvvet tarifi.',
      poster: SPORT_COVER,
      posterFit: 'cover',
      workoutDifficulty: 'Orta',
      workoutRounds: 3,
      workoutCalories: '~210 kcal',
      workoutMoves: [
        MOVE_LIBRARY.push_up,
        MOVE_LIBRARY.squat,
        MOVE_LIBRARY.lunge,
        MOVE_LIBRARY.glute_bridge,
        MOVE_LIBRARY.superman,
        MOVE_LIBRARY.plank,
      ],
      steps: makeWorkoutSteps(
        [
          MOVE_LIBRARY.push_up,
          MOVE_LIBRARY.squat,
          MOVE_LIBRARY.lunge,
          MOVE_LIBRARY.glute_bridge,
          MOVE_LIBRARY.superman,
          MOVE_LIBRARY.plank,
        ],
        3
      ),
      timerSeconds: 1500,
      metaNote: 'Tüm Vücut · 6 Hareket · 3 Tur',
      webSourceLabel: 'Antrenman Tarifi',
      source: 'curated',
    },
    {
      id: 'sp_gc3',
      category: 'Spor',
      subCategory: 'Güç & Core',
      title: 'Bacak & Kalça Yakıcı (Ekipmansız)',
      duration: '15-30 Dakika',
      summary: 'Duvar oturuşu, squat ve köprü ile alt vücudu güçlendiren net seri.',
      backSummary:
        'Alt gövde dayanıklılığını ve dengesini artıran, diz dostu kontrollü tekrarlarla yapılan 3 turluk bacak-kalça tarifi.',
      poster: SPORT_COVER,
      posterFit: 'cover',
      workoutDifficulty: 'Orta',
      workoutRounds: 3,
      workoutCalories: '~175 kcal',
      workoutMoves: [
        MOVE_LIBRARY.squat,
        MOVE_LIBRARY.lunge,
        MOVE_LIBRARY.glute_bridge,
        MOVE_LIBRARY.wall_sit,
        MOVE_LIBRARY.calf_raise,
      ],
      steps: makeWorkoutSteps(
        [
          MOVE_LIBRARY.squat,
          MOVE_LIBRARY.lunge,
          MOVE_LIBRARY.glute_bridge,
          MOVE_LIBRARY.wall_sit,
          MOVE_LIBRARY.calf_raise,
        ],
        3
      ),
      timerSeconds: 1080,
      metaNote: 'Alt Vücut · 5 Hareket · 3 Tur',
      webSourceLabel: 'Antrenman Tarifi',
      source: 'curated',
    },
    {
      id: 'sp_gc4',
      category: 'Spor',
      subCategory: 'Güç & Core',
      title: 'Sırt Sağlığı & Merkez Denge Paketi',
      duration: '15-30 Dakika',
      summary: 'Bel ağrısını önlemeye yardımcı, omurgayı destekleyen kontrollü güç akışı.',
      backSummary:
        'Hız yerine doğru forma odaklan! Bird-dog, dead bug ve superman ile derin duruş kaslarını nazikçe kuvvetlendir.',
      poster: SPORT_COVER,
      posterFit: 'cover',
      workoutDifficulty: 'Başlangıç',
      workoutRounds: 2,
      workoutCalories: '~110 kcal',
      workoutMoves: [
        MOVE_LIBRARY.cat_cow,
        MOVE_LIBRARY.bird_dog,
        MOVE_LIBRARY.dead_bug,
        MOVE_LIBRARY.superman,
        MOVE_LIBRARY.glute_bridge,
      ],
      steps: makeWorkoutSteps(
        [
          MOVE_LIBRARY.cat_cow,
          MOVE_LIBRARY.bird_dog,
          MOVE_LIBRARY.dead_bug,
          MOVE_LIBRARY.superman,
          MOVE_LIBRARY.glute_bridge,
        ],
        2
      ),
      timerSeconds: 840,
      metaNote: 'Bel Dostu · 5 Hareket · 2 Tur',
      webSourceLabel: 'Antrenman Tarifi',
      source: 'curated',
    },
    {
      id: 'sp_gc5',
      category: 'Spor',
      subCategory: 'Güç & Core',
      title: 'İleri Seviye Karın & Yan Karın Meydan Okuması',
      duration: '15-30 Dakika',
      summary: 'Bisiklet mekik, Russian twist ve plank varyasyonlarıyla yoğun core seansı.',
      backSummary:
        'Her harekette beli koruyarak karın duvarını sürekli gergin tut. Set aralarında kısa dinlenmelerle 3 tur tamamla.',
      poster: SPORT_COVER,
      posterFit: 'cover',
      workoutDifficulty: 'İleri',
      workoutRounds: 3,
      workoutCalories: '~165 kcal',
      workoutMoves: [
        MOVE_LIBRARY.plank,
        MOVE_LIBRARY.bicycle_crunch,
        MOVE_LIBRARY.russian_twist,
        MOVE_LIBRARY.mountain_climber,
        MOVE_LIBRARY.side_plank,
      ],
      steps: makeWorkoutSteps(
        [
          MOVE_LIBRARY.plank,
          MOVE_LIBRARY.bicycle_crunch,
          MOVE_LIBRARY.russian_twist,
          MOVE_LIBRARY.mountain_climber,
          MOVE_LIBRARY.side_plank,
        ],
        3
      ),
      timerSeconds: 960,
      metaNote: 'Yoğun Core · 5 Hareket · 3 Tur',
      webSourceLabel: 'Antrenman Tarifi',
      source: 'curated',
    },
  ],
};

const POOL_BY_SUB: Record<string, ExercisePoseKey[]> = {
  Kardiyo: ['arm_circle', 'jumping_jack', 'step_touch', 'high_knees', 'mountain_climber', 'squat_jump', 'burpee', 'plank_walkout', 'lunge'],
  Esneme: ['cat_cow', 'child_pose', 'downward_dog', 'cobra_stretch', 'hamstring_stretch', 'quad_stretch', 'shoulder_stretch', 'spinal_twist', 'knee_hug'],
  'Güç & Core': ['push_up', 'squat', 'lunge', 'glute_bridge', 'plank', 'side_plank', 'dead_bug', 'bicycle_crunch', 'russian_twist', 'superman', 'bird_dog', 'wall_sit', 'calf_raise'],
};

const MIX_TITLES: Record<string, string[]> = {
  Kardiyo: ['Günün Hızlı Kardiyo Karması', 'Evde Ter Atma Programı', 'Dinamik Nabız Serisi', 'Enerjik Interval Tarifi'],
  Esneme: ['Günün Mobilite & Esneme Akışı', 'Yumuşak Gevşeme Reçetesi', 'Eklem Açma & Nefes Rutini', 'Sakin Mat Serisi'],
  'Güç & Core': ['Günün Kuvvet & Denge Karması', 'Evde Form Koruma Tarifi', 'Sıkılaştırıcı Vücut Ağırlığı Serisi', 'Odaklı Güç Programı'],
};

function seededPick<T>(arr: T[], seed: number): T[] {
  const copy = [...arr];
  let s = seed * 9301 + 49297;
  for (let i = copy.length - 1; i > 0; i--) {
    s = (s * 9301 + 49297) % 233280;
    const j = Math.floor((s / 233280) * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

export function generateWorkoutRecipes(subCategory: string, page = 0): ActivityCard[] {
  const base = WORKOUT_CATALOG[subCategory] || WORKOUT_CATALOG.Kardiyo;
  if (page === 0) return base;

  const pool = POOL_BY_SUB[subCategory] || POOL_BY_SUB.Kardiyo;
  const titles = MIX_TITLES[subCategory] || MIX_TITLES.Kardiyo;
  const generated: ActivityCard[] = [];

  for (let i = 0; i < 2; i++) {
    const seed = page * 17 + i * 31 + subCategory.length * 7;
    const chosenKeys = seededPick(pool, seed).slice(0, 5);
    const moves = chosenKeys.map((k) => MOVE_LIBRARY[k]);
    const rounds = subCategory === 'Esneme' ? (i === 0 ? 1 : 2) : i === 0 ? 3 : 4;
    const approxSec = moves.reduce((sum, m) => sum + m.seconds + (m.restSeconds || 10), 0) * rounds;
    const mins = Math.max(8, Math.round(approxSec / 60));
    const title = `${titles[(page + i) % titles.length]} #${page * 2 + i + 1}`;
    const difficulty =
      subCategory === 'Esneme' ? 'Başlangıç' : rounds >= 4 ? 'İleri' : 'Orta';
    const calories =
      subCategory === 'Esneme'
        ? `~${Math.round(mins * 4)} kcal`
        : `~${Math.round(mins * (subCategory === 'Kardiyo' ? 10 : 8))} kcal`;

    generated.push({
      id: `sp_mix_${subCategory.replace(/[^a-zA-Z0-9]/g, '').toLowerCase()}_p${page}_${i}`,
      category: 'Spor',
      subCategory,
      title,
      duration: mins >= 28 ? '30-45 Dakika' : '15-30 Dakika',
      summary: `${moves.length} hareket · ${rounds} tur · Çizimli ve rehberli kişisel antrenman tarifi.`,
      backSummary: `${subCategory} odaklı otomatik hazırlanan ${mins} dakikalık antrenman reçetesi. Her hareketin çizimine dokunarak doğru duruşu inceleyebilirsin.`,
      poster: SPORT_COVER,
      posterFit: 'cover',
      workoutDifficulty: difficulty,
      workoutRounds: rounds,
      workoutCalories: calories,
      workoutMoves: moves,
      steps: makeWorkoutSteps(moves, rounds),
      timerSeconds: mins * 60,
      metaNote: `Özel Karma · ${moves.length} Hareket · ${rounds} Tur`,
      webSourceLabel: 'Antrenman Tarifi',
      source: 'curated',
    });
  }

  return [...generated, ...base];
}

export function getWorkoutMovesForCard(card: ActivityCard): WorkoutMove[] | undefined {
  if (card.workoutMoves && card.workoutMoves.length > 0) return card.workoutMoves;
  const allCurated = Object.values(WORKOUT_CATALOG).flat();
  const match = allCurated.find((w) => w.id === card.id);
  return match?.workoutMoves;
}
