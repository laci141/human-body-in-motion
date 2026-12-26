// Hungarian names and one-line functions of every structure of the model.

/** base name: [Hungarian name, what it does] */
const MUSCLES = {
  rectus_abdominis: ['Egyenes hasizom', 'Előre hajlítja a törzset, és tartja a hasfalat.'],
  external_oblique: ['Külső ferde hasizom', 'Fordítja és oldalra hajlítja a törzset.'],
  internal_oblique: ['Belső ferde hasizom', 'Fordítja és oldalra hajlítja a törzset.'],
  transversus_abdominis: ['Haránt hasizom', 'Övként szorítja össze a hasat, és védi a derekat.'],
  quadratus_lumborum: ['Négyszögű ágyékizom', 'Oldalra hajlítja a derekat, és tartja a medencét.'],
  latissimus_dorsi: ['Széles hátizom', 'Hátra és lefelé húzza a felkart, például húzódzkodáskor.'],
  serratus_anterior: ['Elülső fűrészizom', 'Előre húzza és elforgatja a lapockát.'],
  pectoralis_major_clavicular: ['Nagy mellizom, felső rész', 'Előre és befelé emeli a kart.'],
  pectoralis_major_sternocostal: ['Nagy mellizom, középső rész', 'Befelé húzza a kart, például fekvőtámasznál.'],
  pectoralis_major_abdominal: ['Nagy mellizom, alsó rész', 'Lefelé és befelé húzza a kart.'],
  pectoralis_minor: ['Kis mellizom', 'Előre és lefelé húzza a lapockát.'],
  trapezius_upper: ['Csuklyásizom, felső rész', 'Felhúzza a vállat.'],
  trapezius_middle: ['Csuklyásizom, középső rész', 'Hátra, a gerinc felé húzza a lapockát.'],
  trapezius_lower: ['Csuklyásizom, alsó rész', 'Lefelé húzza és elforgatja a lapockát.'],
  rhomboids: ['Rombuszizmok', 'A gerinc felé húzzák a lapockát.'],
  teres_major: ['Nagy görgetegizom', 'Hátra húzza és befelé forgatja a felkart.'],
  teres_minor: ['Kis görgetegizom', 'Kifelé forgatja a felkart, és a vállízületet tartja.'],
  erector_spinae: ['Gerincmerevítő izom', 'Egyenesen tartja és hátra hajlítja a gerincet.'],
  deep_spinal_muscles: ['Mély hátizmok', 'A csigolyákat tartják és finoman mozgatják.'],
  serratus_posterior_inferior: ['Alsó hátsó fűrészizom', 'Az alsó bordákat húzza lefelé.'],
  intercostals: ['Bordaközi izmok', 'Légzéskor emelik és süllyesztik a bordákat.'],
  sternocleidomastoid: ['Fejbiccentő izom', 'Fordítja és előre hajlítja a fejet.'],
  scalenes: ['Ferde nyakizmok', 'Oldalra hajlítják a nyakat, és emelik a felső bordákat.'],
  levator_scapulae: ['Lapockaemelő izom', 'Felhúzza a lapockát.'],
  splenius: ['Szíjizom', 'Hátra hajlítja és fordítja a fejet.'],
  semispinalis_capitis: ['Fej féltövisizma', 'Hátra hajlítja a fejet.'],
  infrahyoid_muscles: ['Nyelvcsont alatti izmok', 'Nyeléskor és beszédkor lefelé húzzák a nyelvcsontot.'],
  deltoid_anterior: ['Deltaizom, elülső rész', 'Előre emeli a kart.'],
  deltoid_lateral: ['Deltaizom, középső rész', 'Oldalra emeli a kart.'],
  deltoid_posterior: ['Deltaizom, hátsó rész', 'Hátrafelé emeli a kart.'],
  supraspinatus: ['Tövis feletti izom', 'Elindítja a kar oldalra emelését.'],
  infraspinatus: ['Tövis alatti izom', 'Kifelé forgatja a felkart.'],
  subscapularis: ['Lapocka alatti izom', 'Befelé forgatja a felkart.'],
  biceps_brachii_long: ['Kétfejű karizom (bicepsz), hosszú fej', 'Hajlítja a könyököt, és kifelé fordítja az alkart.'],
  biceps_brachii_short: ['Kétfejű karizom (bicepsz), rövid fej', 'Hajlítja a könyököt, és kifelé fordítja az alkart.'],
  coracobrachialis: ['Hollócsőr-karizom', 'Előre és befelé húzza a felkart.'],
  brachialis: ['Karizom (brachialis)', 'A könyök legerősebb hajlítója, a bicepsz alatt.'],
  triceps_long: ['Háromfejű karizom (tricepsz), hosszú fej', 'Kinyújtja a könyököt.'],
  triceps_lateral: ['Háromfejű karizom (tricepsz), külső fej', 'Kinyújtja a könyököt.'],
  triceps_medial: ['Háromfejű karizom (tricepsz), belső fej', 'Kinyújtja a könyököt.'],
  anconeus: ['Könyökizom', 'Segít kinyújtani a könyököt.'],
  brachioradialis: ['Kar-orsócsonti izom', 'Hajlítja a könyököt, például kalapács emelésekor.'],
  pronator_teres: ['Kerek borintó izom', 'Tenyérrel lefelé fordítja az alkart.'],
  pronator_quadratus: ['Négyszögű borintó izom', 'Tenyérrel lefelé fordítja az alkart.'],
  supinator: ['Hanyintó izom', 'Tenyérrel felfelé fordítja az alkart.'],
  flexor_carpi_radialis: ['Orsócsonti csuklóhajlító', 'Hajlítja a csuklót a hüvelykujj oldalán.'],
  flexor_carpi_ulnaris: ['Singcsonti csuklóhajlító', 'Hajlítja a csuklót a kisujj oldalán.'],
  palmaris_longus: ['Hosszú tenyérizom', 'Hajlítja a csuklót; van, akinek nincs is.'],
  flexor_digitorum_superficialis: ['Felületes ujjhajlító izom', 'Behajlítja az ujjakat.'],
  flexor_digitorum_profundus: ['Mély ujjhajlító izom', 'Az ujjak végpercét is behajlítja.'],
  flexor_pollicis_longus: ['Hosszú hüvelykujjhajlító', 'Behajlítja a hüvelykujjat.'],
  extensor_carpi_radialis_longus: ['Hosszú orsócsonti csuklófeszítő', 'Hátra feszíti a csuklót.'],
  extensor_carpi_radialis_brevis: ['Rövid orsócsonti csuklófeszítő', 'Hátra feszíti a csuklót.'],
  extensor_carpi_ulnaris: ['Singcsonti csuklófeszítő', 'Hátra feszíti a csuklót a kisujj oldalán.'],
  extensor_digitorum: ['Ujjfeszítő izom', 'Kinyújtja az ujjakat.'],
  thumb_extensors: ['Hüvelykujj-feszítő izmok', 'Kinyújtják és eltávolítják a hüvelykujjat.'],
  thenar_muscles: ['Hüvelykpárna izmai', 'A hüvelykujjat a tenyér felé mozgatják.'],
  hypothenar_muscles: ['Kisujjpárna izmai', 'A kisujjat mozgatják.'],
  adductor_pollicis: ['Hüvelykujj-közelítő izom', 'A tenyérhez szorítja a hüvelykujjat.'],
  interossei_hand: ['Kéz csontközti izmai', 'Szétterpesztik és összezárják az ujjakat.'],
  lumbricals_hand: ['Kéz gilisztaizmai', 'Az ujjak alapízületét hajlítják.'],
  gluteus_maximus: ['Nagy farizom', 'Kinyújtja a csípőt: felállás, lépcsőzés, futás.'],
  gluteus_medius: ['Középső farizom', 'Oldalra emeli a combot, és járáskor vízszintesen tartja a medencét.'],
  gluteus_minimus: ['Kis farizom', 'Oldalra emeli és befelé forgatja a combot.'],
  tensor_fasciae_latae: ['Combpólya-feszítő izom', 'Feszíti a comb külső szalagját, és segít hajlítani a csípőt.'],
  piriformis: ['Körte alakú izom', 'Kifelé forgatja a combot.'],
  deep_hip_rotators: ['Mély csípőforgató izmok', 'Kifelé forgatják a combot, és tartják a csípőt.'],
  pelvic_floor: ['Medencefenék izmai', 'Alulról tartják a kismedence szerveit.'],
  iliacus: ['Csípőizom', 'Hajlítja a csípőt: felemeli a combot.'],
  psoas_major: ['Nagy horpaszizom', 'A csípő fő hajlítója: felemeli a combot.'],
  sartorius: ['Szabóizom', 'A test leghosszabb izma: hajlítja a csípőt és a térdet.'],
  rectus_femoris: ['Négyfejű combizom, egyenes fej', 'Kinyújtja a térdet, és hajlítja a csípőt.'],
  vastus_lateralis: ['Négyfejű combizom, külső fej', 'Kinyújtja a térdet.'],
  vastus_medialis: ['Négyfejű combizom, belső fej', 'Kinyújtja a térdet, és vezeti a térdkalácsot.'],
  vastus_intermedius: ['Négyfejű combizom, középső fej', 'Kinyújtja a térdet.'],
  adductor_longus: ['Hosszú combközelítő izom', 'Befelé húzza a combot.'],
  adductor_brevis: ['Rövid combközelítő izom', 'Befelé húzza a combot.'],
  adductor_magnus: ['Nagy combközelítő izom', 'Befelé húzza a combot, és segít kinyújtani a csípőt.'],
  gracilis: ['Karcsú combizom', 'Befelé húzza a combot, és segít hajlítani a térdet.'],
  pectineus: ['Fésűizom', 'Befelé húzza és hajlítja a combot.'],
  biceps_femoris_long: ['Kétfejű combizom, hosszú fej', 'Hajlítja a térdet, és kinyújtja a csípőt.'],
  biceps_femoris_short: ['Kétfejű combizom, rövid fej', 'Hajlítja a térdet.'],
  semitendinosus: ['Félig inas izom', 'Hajlítja a térdet, és kinyújtja a csípőt.'],
  semimembranosus: ['Félig hártyás izom', 'Hajlítja a térdet, és kinyújtja a csípőt.'],
  gastrocnemius_medial: ['Kétfejű lábikraizom, belső fej', 'Lefelé feszíti a lábfejet: elrugaszkodás, ugrás.'],
  gastrocnemius_lateral: ['Kétfejű lábikraizom, külső fej', 'Lefelé feszíti a lábfejet: elrugaszkodás, ugrás.'],
  soleus: ['Gázlóizom', 'Lefelé feszíti a lábfejet, és álláskor végig dolgozik.'],
  popliteus: ['Térdhajlati izom', 'Kioldja a kinyújtott térd zárját.'],
  tibialis_posterior: ['Hátsó sípcsonti izom', 'A talp boltozatát tartja.'],
  tibialis_anterior: ['Elülső sípcsonti izom', 'Felhúzza a lábfejet, hogy lépéskor ne akadjon el.'],
  flexor_digitorum_longus: ['Hosszú lábujjhajlító izom', 'Behajlítja a lábujjakat.'],
  flexor_hallucis_longus: ['Hosszú öregujjhajlító izom', 'Az öregujjal löki el a talajt.'],
  flexor_hallucis_brevis: ['Rövid öregujjhajlító izom', 'Behajlítja az öregujjat.'],
  flexor_digitorum_brevis: ['Rövid lábujjhajlító izom', 'Behajlítja a lábujjakat, és tartja a talpboltozatot.'],
  extensor_digitorum_longus: ['Hosszú lábujjfeszítő izom', 'Felhúzza a lábujjakat és a lábfejet.'],
  extensor_hallucis_longus: ['Hosszú öregujjfeszítő izom', 'Felhúzza az öregujjat.'],
  extensor_hallucis_brevis: ['Rövid öregujjfeszítő izom', 'Felhúzza az öregujjat.'],
  fibularis_longus: ['Hosszú szárkapcsi izom', 'Kifelé billenti a lábfejet, és a boka oldalát védi.'],
  fibularis_brevis: ['Rövid szárkapcsi izom', 'Kifelé billenti a lábfejet.'],
  abductor_hallucis: ['Öregujj-távolító izom', 'Tartja a talp belső boltozatát.'],
  adductor_hallucis: ['Öregujj-közelítő izom', 'Tartja a talp haránt boltozatát.'],
  little_toe_muscles: ['Kislábujj izmai', 'A kislábujjat mozgatják.'],
  interossei_foot: ['Láb csontközti izmai', 'A lábujjakat mozgatják, és feszesen tartják a lábfejet.'],
  // sinews and other soft parts
  linea_alba: ['Fehér vonal', 'Inas csík a hasfal közepén, itt találkoznak a hasizmok.'],
  thoracolumbar_fascia: ['Ágyéki izompólya', 'Erős inas lemez, amely a hát izmait fogja össze.'],
  iliotibial_tract: ['Csípő-sípcsonti szalag', 'Inas szalag a comb külső oldalán, járáskor a térdet tartja.'],
  calcaneal_tendon: ['Achilles-ín', 'A lábikra erejét viszi a sarokra; a test legerősebb ina.'],
  patellar_ligament: ['Térdkalácsszalag', 'A térdkalácsot köti a sípcsonthoz.'],
  larynx: ['Gége', 'A légutat védi, és itt keletkezik a hang.'],
  flexor_retinaculum: ['Csuklószalag', 'Leszorítja az ujjhajlító inakat a csuklónál.'],
  long_plantar_ligament: ['Hosszú talpi szalag', 'A talp hosszanti boltozatát tartja.'],
  meniscus_medial: ['Belső meniszkusz', 'Félhold alakú porc: elosztja a térdre jutó terhelést.'],
  meniscus_lateral: ['Külső meniszkusz', 'Félhold alakú porc: elosztja a térdre jutó terhelést.'],
};

const FACE = {
  corrugator_supercilii: ['Szemöldökráncoló izom', 'm. corrugator supercilii', 'Összehúzza a szemöldököt.'],
  deep_part_of_masseter: ['Rágóizom, mély rész', 'm. masseter, pars profunda', 'Rágáskor felhúzza az állkapcsot.'],
  superficial_part_of_masseter: ['Rágóizom, felületes rész', 'm. masseter, pars superficialis', 'Rágáskor felhúzza az állkapcsot.'],
  inferior_head_of_lateral_pterygoid: ['Külső röpizom, alsó fej', 'm. pterygoideus lateralis', 'Előre húzza az állkapcsot.'],
  superior_head_of_lateral_pterygoid: ['Külső röpizom, felső fej', 'm. pterygoideus lateralis', 'Az állkapocsízület porcát vezeti.'],
  medial_pterygoid: ['Belső röpizom', 'm. pterygoideus medialis', 'Rágáskor felhúzza az állkapcsot.'],
  depressor_anguli_oris: ['Szájzuglehúzó izom', 'm. depressor anguli oris', 'Lefelé húzza a száj sarkát.'],
  depressor_labii_inferioris: ['Alsó ajak lehúzója', 'm. depressor labii inferioris', 'Lefelé húzza az alsó ajkat.'],
  frontalis: ['Homlokizom', 'm. frontalis', 'Felhúzza a szemöldököt.'],
  levator_labii_superioris: ['Felső ajak emelője', 'm. levator labii superioris', 'Felhúzza a felső ajkat.'],
  mentalis: ['Állizom', 'm. mentalis', 'Felhúzza az áll bőrét.'],
  nasalis: ['Orrizom', 'm. nasalis', 'Az orrnyílást szűkíti és tágítja.'],
  orbicularis_oris: ['Száj körüli izom', 'm. orbicularis oris', 'Összezárja az ajkakat.'],
  orbital_part_of_orbicularis_oculi: ['Szem körüli izom, külső rész', 'm. orbicularis oculi', 'Szorosan becsukja a szemet.'],
  palpebral_part_of_orbicularis_oculi: ['Szem körüli izom, szemhéji rész', 'm. orbicularis oculi', 'Pislogáskor lecsukja a szemhéjat.'],
  procerus: ['Orrnyergi izom', 'm. procerus', 'Ráncolja az orrnyerget.'],
  risorius: ['Nevetőizom', 'm. risorius', 'Oldalra húzza a száj sarkát.'],
  temporalis: ['Halántékizom', 'm. temporalis', 'Rágáskor felhúzza az állkapcsot.'],
  zygomaticus_major: ['Nagy járomcsonti izom', 'm. zygomaticus major', 'Mosolygáskor felhúzza a száj sarkát.'],
  zygomaticus_minor: ['Kis járomcsonti izom', 'm. zygomaticus minor', 'Felhúzza a felső ajkat.'],
};

const BONES = {
  femur: ['Combcsont', 'femur', 'A test leghosszabb és legerősebb csontja.'],
  tibia: ['Sípcsont', 'tibia', 'A testsúlyt viszi a térdtől a bokáig.'],
  fibula: ['Szárkapocscsont', 'fibula', 'A boka külső oldalát tartja, és izmok tapadnak rajta.'],
  patella: ['Térdkalács', 'patella', 'Csigaként vezeti a négyfejű combizom inát.'],
  humerus: ['Felkarcsont', 'humerus', 'A vállat köti össze a könyökkel.'],
  radius: ['Orsócsont', 'radius', 'Az alkar csontja a hüvelykujj oldalán; elfordul a singcsont körül.'],
  ulna: ['Singcsont', 'ulna', 'Az alkar csontja a kisujj oldalán; zsanérként fogja a felkarcsontot.'],
  clavicle: ['Kulcscsont', 'clavicula', 'A vállat távol tartja a törzstől.'],
  scapula: ['Lapocka', 'scapula', 'Izmok mozgatják, és ezen ül a vállízület.'],
  hip_bone: ['Medencecsont', 'os coxae', 'A gerincről a lábakra viszi át a testsúlyt.'],
  sacrum: ['Keresztcsont', 'os sacrum', 'Összenőtt csigolyák, a medence hátsó része.'],
  atlas: ['Fejgyám (1. nyakcsigolya)', 'atlas', 'Ezen bólint a fej.'],
  axis: ['Tengelycsigolya (2. nyakcsigolya)', 'axis', 'A tengelye körül fordul a fej.'],
  body_of_sternum: ['Szegycsont teste', 'corpus sterni', 'A bordák elöl ehhez kapcsolódnak.'],
  manubrium: ['Szegycsont markolata', 'manubrium sterni', 'A kulcscsontok ehhez csatlakoznak.'],
  xiphoid_process: ['Kardnyúlvány', 'processus xiphoideus', 'A szegycsont alsó csúcsa.'],
  mandible: ['Állkapocs', 'mandibula', 'A koponya egyetlen nagy mozgó csontja.'],
  maxilla: ['Felső állcsont', 'maxilla', 'A felső fogakat tartja.'],
  frontal_bone: ['Homlokcsont', 'os frontale', 'Az agyat védi elölről.'],
  parietal_bone: ['Falcsont', 'os parietale', 'A koponya teteje és oldala.'],
  occipital_bone: ['Nyakszirtcsont', 'os occipitale', 'Itt lép ki a gerincvelő a koponyából.'],
  temporal_bone: ['Halántékcsont', 'os temporale', 'Benne van a belső fül.'],
  sphenoid_bone: ['Ékcsont', 'os sphenoidale', 'A koponyaalap közepe.'],
  ethmoid: ['Rostacsont', 'os ethmoidale', 'Az orrüreg és a szemüreg között van.'],
  vomer: ['Ekecsont', 'vomer', 'Az orrsövény csontos része.'],
  zygomatic_bone: ['Járomcsont', 'os zygomaticum', 'Az arc kiálló csontja a szem alatt.'],
  nasal_bone: ['Orrcsont', 'os nasale', 'Az orrnyereg csontja.'],
  lacrimal_bone: ['Könnycsont', 'os lacrimale', 'Az arckoponya legkisebb csontja.'],
  palatine_bone: ['Szájpadcsont', 'os palatinum', 'A kemény szájpad hátsó része.'],
  inferior_nasal_concha: ['Alsó orrkagyló', 'concha nasalis inferior', 'Melegíti a belélegzett levegőt.'],
  calcaneus: ['Sarokcsont', 'calcaneus', 'Ezen tapad az Achilles-ín.'],
  talus: ['Ugrócsont', 'talus', 'A sípcsontról a lábfejre viszi át a testsúlyt.'],
  navicular_bone_of_foot: ['Sajkacsont (láb)', 'os naviculare', 'A talpboltozat csúcsa.'],
  cuboid_bone: ['Köbcsont', 'os cuboideum', 'A lábtő külső csontja.'],
  medial_cuneiform_bone: ['Belső ékcsont', 'os cuneiforme mediale', 'Lábtőcsont.'],
  intermediate_cuneiform_bone: ['Középső ékcsont', 'os cuneiforme intermedium', 'Lábtőcsont.'],
  lateral_cuneiform_bone: ['Külső ékcsont', 'os cuneiforme laterale', 'Lábtőcsont.'],
  scaphoid: ['Sajkacsont (kéz)', 'os scaphoideum', 'Kéztőcsont, eséskor gyakran ez törik.'],
  lunate: ['Holdascsont', 'os lunatum', 'Kéztőcsont.'],
  pisiform: ['Borsócsont', 'os pisiforme', 'Kéztőcsont.'],
  trapezium: ['Trapézcsont', 'os trapezium', 'Kéztőcsont, a hüvelykujj nyeregízülete van rajta.'],
  trapezoid: ['Kis trapézcsont', 'os trapezoideum', 'Kéztőcsont.'],
  capitate: ['Fejescsont', 'os capitatum', 'A legnagyobb kéztőcsont.'],
  hamate: ['Horgascsont', 'os hamatum', 'Kéztőcsont.'],
  triquetral: ['Háromszögletű csont', 'os triquetrum', 'Kéztőcsont.'],
  external_ear: ['Fülkagyló', 'auricula', 'Rugalmas porc, összegyűjti a hangot.'],
  sclera: ['Szemgolyó', 'bulbus oculi', 'Hat apró izom mozgatja.'],
  lateral_nasal_cartilage: ['Orr oldalsó porca', 'cartilago nasi lateralis', 'Az orr formáját adja.'],
  major_alar_cartilage: ['Orrszárnyporc', 'cartilago alaris major', 'Nyitva tartja az orrnyílást.'],
  septal_nasal_cartilage: ['Orrsövényporc', 'cartilago septi nasi', 'Kettéválasztja az orrüreget.'],
};

const ORDER = { first: 1, second: 2, third: 3, fourth: 4, fifth: 5, sixth: 6, seventh: 7, eighth: 8, ninth: 9, tenth: 10, eleventh: 11, twelfth: 12 };
const ROMAN = ['', 'I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII', 'IX', 'X', 'XI', 'XII'];
const REGION = { cervical: ['nyakcsigolya', 'cervicalis', 'A legmozgékonyabb gerincszakasz része.'], thoracic: ['hátcsigolya', 'thoracica', 'Bordapár kapcsolódik hozzá.'], lumbar: ['ágyékcsigolya', 'lumbalis', 'Itt a legnagyobb a gerinc terhelése.'] };
const PHALANX = { proximal: ['alapperce', 'proximalis'], middle: ['középperce', 'media'], distal: ['végperce', 'distalis'] };
const DIGIT = {
  thumb: 'Hüvelykujj', index_finger: 'Mutatóujj', middle_finger: 'Középső ujj', ring_finger: 'Gyűrűsujj', little_finger: 'Kisujj',
  big_toe: 'Öregujj', second_toe: '2. lábujj', third_toe: '3. lábujj', fourth_toe: '4. lábujj', little_toe: 'Kislábujj',
};
const TOOTH = { incisor: ['metszőfog', 'dens incisivus'], canine: ['szemfog', 'dens caninus'], premolar: ['kisőrlőfog', 'dens premolaris'], molar: ['nagyőrlőfog', 'dens molaris'] };
const upper = s => s[0].toUpperCase() + s.slice(1);

/** { hu, la, side, what } of a structure of the model. */
export function describe(part) {
  const full = part.name;
  if (!/^[bh]:/.test(full)) {
    const side = full.endsWith('_r') ? 'jobb' : full.endsWith('_l') ? 'bal' : '', base = side ? full.slice(0, -2) : full;
    const [hu, what] = MUSCLES[base];
    const la = part.la || base.replace('_', ' ') + 'is'; // only the menisci have no Latin name in the model
    return { hu, la, side, what };
  }
  const raw = full.slice(2), side = /(^|_)right_/.test(raw) ? 'jobb' : /(^|_)left_/.test(raw) ? 'bal' : '';
  const n = raw.replace(/(^|_)(right|left)_/, '$1');
  const known = full[0] === 'h' ? FACE[n] : BONES[n];
  if (known) return { hu: known[0], la: known[1], side, what: known[2] };
  let m;
  if ((m = n.match(/^(\w+)_phalanx_of_(\w+)$/))) return { hu: `${DIGIT[m[2]]} ${PHALANX[m[1]][0]}`, la: `phalanx ${PHALANX[m[1]][1]}`, side, what: 'Ujjperccsont.' };
  if ((m = n.match(/^intervertebral_disk_of_(\w+)$/))) {
    const v = m[1] === 'axis' ? 'a 2. nyakcsigolya' : describe({ name: 'b:' + m[1] }).hu.replace(/^(\d+)/, d => (d === '1' || d === '5' ? `az ${d}` : `a ${d}`));
    return { hu: 'Porckorong', la: 'discus intervertebralis', side, what: `Rugalmas párna ${v} alatt, elnyeli az ütést.` };
  }
  if ((m = n.match(/^(\w+)_(cervical|thoracic|lumbar)_vertebra$/))) { const k = ORDER[m[1]], r = REGION[m[2]]; return { hu: `${k}. ${r[0]}`, la: `vertebra ${r[1]} ${ROMAN[k]}`, side, what: r[2] }; }
  if ((m = n.match(/^(\w+)_rib$/))) { const k = ORDER[m[1]]; return { hu: `${k}. borda`, la: `costa ${ROMAN[k]}`, side, what: k > 10 ? 'Lengőborda: elöl nem kapcsolódik semmihez.' : 'A szívet és a tüdőt védi.' }; }
  if ((m = n.match(/^(\w+)_costal_cartilage$/))) return { hu: `${ORDER[m[1]]}. bordaporc`, la: 'cartilago costalis', side, what: 'Rugalmasan köti a bordát a szegycsonthoz.' };
  if ((m = n.match(/^(\w+)_metacarpal_bone$/))) return { hu: `${ORDER[m[1]]}. kézközépcsont`, la: `os metacarpale ${ROMAN[ORDER[m[1]]]}`, side, what: 'A tenyér csontja.' };
  if ((m = n.match(/^(\w+)_metatarsal_bone$/))) return { hu: `${ORDER[m[1]]}. lábközépcsont`, la: `os metatarsale ${ROMAN[ORDER[m[1]]]}`, side, what: 'A talpboltozat része.' };
  if ((m = n.match(/^(upper|lower)_(?:(\w+)_)?secondary_(incisor|canine|premolar|molar)_tooth$/))) {
    const place = { central: 'középső ', lateral: 'oldalsó ', first: '1. ', second: '2. ' }[m[2]] || '';
    return { hu: upper(`${m[1] === 'upper' ? 'felső' : 'alsó'} ${place}${TOOTH[m[3]][0]}`), la: TOOTH[m[3]][1], side, what: 'A test legkeményebb anyaga, a zománc fedi.' };
  }
  throw new Error(`No name for ${full}`);
}
