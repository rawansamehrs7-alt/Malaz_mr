const firebaseConfig = {
    apiKey: "AIzaSyCKrmlcgB3L1KJ726h__D9M-MOGXuIt-ac",
    authDomain: "malaz-46b0f.firebaseapp.com",
    databaseURL: "https://malaz-46b0f-default-rtdb.firebaseio.com",
    projectId: "malaz-46b0f",
    storageBucket: "malaz-46b0f.firebasestorage.app",
    messagingSenderId: "481902675512",
    appId: "1:481902675512:web:0b49a13565d6641b4a48cd",
    measurementId: "G-YP1XWQB5V"
};

firebase.initializeApp(firebaseConfig);
const database = firebase.database();

let currentUser = localStorage.getItem('malaz_user_id');

let appData = {
    rawanPages: 0,
    hamoudyPages: 0,
    goal: 0,
    prayers: {},
    dhikr: {},
    myDuas: [],
    challenges: {},
    quest: "اضغط لتلقي مهمة اليوم"
};

window.onload = function() {
    if (!currentUser) {
        document.getElementById('user-selector').classList.remove('hidden');
    } else {
        startSync();
    }
};

function identifyUser(name) {
    localStorage.setItem('malaz_user_id', name);
    currentUser = name;
    document.getElementById('user-selector').classList.add('hidden');
    startSync();
}

function startSync() {
    database.ref('shared_data').on('value', (snapshot) => {
        const cloudData = snapshot.val();
        if (cloudData) {
            appData.rawanPages = cloudData.rawanPages || 0;
            appData.hamoudyPages = cloudData.hamoudyPages || 0;
            appData.goal = cloudData.goal || 0;
            
            // السطرين دول أهم حاجة عشان التحديات متتمسحش
            appData.challenges = cloudData.challenges || {}; 
            renderChallenges();
            // ضيفي دول جوه startSync
            appData.dhikr = cloudData.dhikr || {}; 
            renderDhikrs(); // إعادة رسم السبحة كل ما حد يسبح
           
            document.getElementById('sticky-note-text').innerText = cloudData.stickyNote || "في انتظار أول كلمة..";
            refreshUI();
        }
    });
    // ... باقي الدالة

    fetchPrayerTimes();
    renderPrayers();
    renderDhikrs();
    renderStars();
    renderChallenges();
    checkNightTime();
    showPage('home-page');
}

async function fetchPrayerTimes() {
    try {
        const res = await fetch('https://api.aladhan.com/v1/timingsByCity?city=Cairo&country=Egypt&method=5');
        const data = await res.json();
        const t = data.data.timings;
        document.getElementById('times-list').innerHTML = `<div>فجر: ${t.Fajr}</div><div>ظهر: ${t.Dhuhr}</div><div>عصر: ${t.Asr}</div><div>مغرب: ${t.Maghrib}</div><div>عشاء: ${t.Isha}</div>`;
    } catch (e) { document.getElementById('times-list').innerText = "📍 توقيت القاهرة"; }
}

function refreshUI() {
    const rawanPer = Math.min((appData.rawanPages / 604) * 100, 100).toFixed(1);
    const hamoudyPer = Math.min((appData.hamoudyPages / 604) * 100, 100).toFixed(1);

    document.getElementById('rawan-fill').style.width = rawanPer + "%";
    document.getElementById('hamoudy-fill').style.width = hamoudyPer + "%";
    document.getElementById('reema-stat').innerText = `${appData.rawanPages} صفحة`;
    document.getElementById('hamoudy-stat').innerText = `${appData.hamoudyPages} صفحة`;

    const myPages = (currentUser === 'rawan') ? appData.rawanPages : appData.hamoudyPages;
    const myPer = Math.min((myPages / 604) * 100, 100).toFixed(1);
    document.getElementById('quran-personal-fill').style.width = myPer + "%";
    document.getElementById('save-hint').innerText = `يا ${currentUser === 'rawan' ? 'روانه' : 'حمودتي'}، إنت قراءت ${myPages}`;
    document.getElementById('quran-frame').src = `https://quran.com/page/${Math.min(myPages + 1, 604)}?locale=ar`;

     const heart = document.querySelector('.heart-center');
    if (rawanPer >= 50 || hamoudyPer >= 50) heart.style.color = "var(--gold)";

    if (appData.goal > 0) {
        document.getElementById('goal-input-area').classList.add('hidden');
        document.getElementById('plan-details').classList.remove('hidden');
        const daily = Math.ceil((appData.goal * 604) / 30);
        const perP = Math.ceil(daily / 5);
        document.getElementById('khatma-summary').innerText = `خطتك يا حمودتي: ختم القرآن ${appData.goal} مرة. وردك اليومي: ${daily} صفحة.`;
        document.getElementById('khatma-split').innerText = `💡 التقسيمة: لو قرأت ${perPrayer} صفحات بعد كل صلاة، هتختم وإنت مرتاح جداً.`;
        document.getElementById('khatma-cheer').innerText = "عاش يا حمودتي! نية زي الفل وربنا هيفتح عليك فتوح العارفين.. استعن بالله وابدأ!";
    } else {
        document.getElementById('goal-input-area').classList.remove('hidden');
        document.getElementById('plan-details').classList.add('hidden');
    }

    let score = (myPages / 6) + (Object.keys(appData.prayers).length * 10);
    document.getElementById('spirit-fill').style.width = Math.min(score, 100) + "%";
}

function updatePages() {
    const val = parseInt(document.getElementById('add-pages-quran').value);
    if (val > 0) {
        const key = (currentUser === 'rawan') ? 'rawanPages' : 'hamoudyPages';
        database.ref('shared_data').transaction((current) => {
            if (!current) current = {};
            current[key] = (current[key] || 0) + val;
            return current;
        });
        document.getElementById('add-pages-quran').value = "";
    }
}

function setKhatmaGoal() {
    const v = document.getElementById('goal-input').value;
    if (v > 0) {
        database.ref('shared_data').update({ goal: parseInt(v) });
    }
}

function resetGoal() { if (confirm("تغيير الخطة؟")) database.ref('shared_data').update({ goal: 0 }); }

const prayerData = [
    { n: 'الفجر', a: 'الفجر رزق يومك.. اقعد بعدها 5 دقايق قول أذكارك وشوف السكينة.', d: 'يا رب نور وجه حمودتي وافتحله أبواب الرزق والتوفيق من حيث لا يحتسب، واجعله دايماً في ذمتك وحفظك.' },
    { n: 'الظهر', a: 'محطة الراحة في زحمة يومك.. صلي السنن وجدد نيتك إن تعبك في شغلك جهاد.', d: 'يا رب أعن حمودتي على ثقل اليوم، وارزقه القوة والبركة في كل خطوة بيخطيها، وافتحله أبواب فضلك.' },
    { n: 'العصر', a: 'صلاة الوسطى.. ادعي بظهر الغيب لينا دلوقتِ، الملك بيقولك ولك بمثله.', d: 'يا رب احفظه واجبر خاطره جبر يتعجب له أهل السماء والأرض، واكتبله الخير في كل اللي جاي.' },
    { n: 'المغرب', a: 'اللهم لك صمت.. ليك دعوة مستجابة دلوقتِ، اطلب من الكريم كل اللي في نفسك ومستحيل يكسفك.', d: 'يا رب ارزق حمودتي فرحة تنسيه كل تعب الدنيا، واستجب لدعواته اللي بيخبيها في سجدته.' },
    { n: 'العشاء', a: 'وقت التراويح.. خلي روحك ترفرف مع الآيات، دي جنة رمضان اللي بتطبطب على قلوبنا.', d: 'يا رب نور قلب حمودي بنور القرآن، واكتبه من عتقاء هذا الشهر الكريم، واجمعنا دايماً على طاعتك.' }
];

function renderPrayers() {
    const grid = document.getElementById('prayer-grid'); grid.innerHTML = "";
    prayerData.forEach(p => {
        const div = document.createElement('div');
        div.className = `p-card ${appData.prayers[p.n] ? 'done' : ''}`;
        div.innerText = p.n;
        div.onclick = () => {
            appData.prayers[p.n] = !appData.prayers[p.n];
            renderPrayers();
            const box = document.getElementById('prayer-action'); box.classList.remove('hidden');
            document.getElementById('p-title').innerText = "بعد صلاة " + p.n;
            document.getElementById('p-advise').innerText = p.a;
            document.getElementById('p-dua').innerText = p.d;
        };
        grid.appendChild(div);
    });
}

   const dhikrBank =["سبحان الله وبحمده سبحان الله العظيم", "أستغفر الله", "اللهم إنك عفو كريم تحب العفو فاعف عنا", "اللهم صلِّ على محمد وعلى آل محمد، كما صليت على إبراهيم وعلى آل إبراهيم، إنك حميد مجيد، اللهم بارك على محمد وعلى آل محمد، كما باركت على إبراهيم وعلى آل إبراهيم، إنك حميد مجيد", "لا اله الا انت سبحانك اني كنت من الظالمين " ,"لا حول ولا قوة إلا بالله" , "لا إله إلا الله"];
  
function renderDhikrs() {
    const cont = document.getElementById('dhikr-container'); 
    if(!cont) return;
    cont.innerHTML = ""; 

    dhikrBank.forEach((d, i) => {
        const div = document.createElement('div');
        div.className = "dhikr-item";
        
        // جلب الداتا لروان وحمودتي من السحابة
        const rawanVal = (appData.dhikr && appData.dhikr[i]) ? appData.dhikr[i].rawan || 0 : 0;
        const hamoudyVal = (appData.dhikr && appData.dhikr[i]) ? appData.dhikr[i].hamoudy || 0 : 0;

        div.innerHTML = `
            <div class="dhikr-info">${d}</div>
            <div class="counters-flex">
                <div class="user-counter" onclick="addDhikrCount(${i}, 'rawan')">
                    <small>روانه الجميله العسل السكره 😌👸</small>
                    <span class="counter-num">${rawanVal}</span>
                </div>
                <div class="user-counter" onclick="addDhikrCount(${i}, 'hamoudy')">
                    <small>حمودتي 🤴</small>
                    <span class="counter-num hamoudy-num">${hamoudyVal}</span>
                </div>
            </div>
        `;
        cont.appendChild(div);
    });
}
function addDhikrCount(dhikrIndex, user) {
    // التأكد إن الشخص بيسبح لنفسه بس (اختياري)
    // if (user !== currentUser) return; 

    if (!appData.dhikr) appData.dhikr = {};
    if (!appData.dhikr[dhikrIndex]) appData.dhikr[dhikrIndex] = { rawan: 0, hamoudy: 0 };
    
    // زيادة العداد
    appData.dhikr[dhikrIndex][user] += 1;

    // حفظ في Firebase (مزامنة لحظية)
    database.ref('shared_data/dhikr/' + dhikrIndex).update({
        [user]: appData.dhikr[dhikrIndex][user]
    });
}

function showPage(id) { document.querySelectorAll('.app-page').forEach(p => p.classList.remove('active')); document.getElementById(id).classList.add('active'); }
function saveDuaStar() { const i = document.getElementById('dua-input'); if(i.value){appData.myDuas.push(i.value); i.value=""; renderStars();}}
function renderStars() { const c = document.getElementById('stars-display'); c.innerHTML=""; appData.myDuas.forEach(d=>{ const div=document.createElement('div'); div.className="star-card"; div.innerHTML="✨ "+d; c.appendChild(div);}); }
// مصفوفة التحديات الـ 30 يوم (تقدري تغيري الكلام براحتك)
const thirtyDayTasks =[
    "يوم 1: صلي ركعتين بنية خالصة لله وادعي ربنا يباركلنا.",
    "يوم 2: حط مية لعصفورة أو قطة وخلي قلبك حنين كدا دايماً.",
    "يوم 3: كلم حد من قرايبك مكلمتوش من زمان اسأل عليه.",
    "يوم 4: طلع صدقة النهاردة ولو جنيه واحد بنية فك الكرب.",
    "يوم 5: اقرأ سورة الملك قبل ما تنام عشان تنور قبرك.",
    "يوم 6: صلي على النبي 1000 مرة.. الصلاة عليه مفتاح الفرج.",
    "يوم 7: سامح كل اللي غلطوا في حقك عشان ربنا يسامحنا.",
    "يوم 8: اجبر خاطر حد بكلمة حلوة النهاردة.",
    "يوم 9: اقرأ ورد القرآن بتركيز وتدبر مش مجرد صفحات وخلاص.",
    "يوم 10: ثلث رمضان خلص! صلي ركعتين قيام ليل واشكر ربنا.",
    "يوم 11: افطر مع حد غريب أو عامل بسيط وفرحه.",
    "يوم 12: ادعي لموتى المسلمين بالاسم.. هما محتاجين دعواتك.",
    "يوم 13: حافظ على السنن الرواتب النهاردة كلها (12 ركعة).",
    "يوم 14: سبح 100 مرة بعد كل صلاة النهاردة.",
    "يوم 15: نص رمضان! قول 'يا رب نتجوز قريب' في سجودك (أهم مهمة 😂).",
    "يوم 16: صلي الفجر في وقته واقعد قول أذكار الصباح.",
    "يوم 17: اطعم مسكيناً أو تبرع بوجبة إفطار صائم.",
    "يوم 18: اسجد سجدة شكر لله على نعمة وجودي في حياتك ( 😎).",
    "يوم 19: اقرأ تفسير آية واحدة بتركيز النهاردة.",
    "يوم 20: ابدأ الليالي العشر الأواخر بهمة عالية.. قربنا!",
    "يوم 21: اجتهد في الدعاء من قلبك.",
    "يوم 22: حافظ على أذكار الصباح والمساء من غير ما تنسى.",
    "يوم 23: صلي اليوم كله في المسجد .",
    "يوم 24: ساعد مامتك أو والدك في البيت النهاردة وفرحهم.",
    "يوم 25: استعد لليلة القدر بالدعاء والذكر والصدقة.",
    "يوم 26: صلي التهجد بخشوع وادعي ربنا يجمعنا في بيت واحد قريب جداً.",
    "يوم 27: ليلة محتملة للقدر.. قول 'اللهم إنك عفو كريم تحب العفو فاعفُ عني'.",
    "يوم 28: نظف قلبك واستعد للعيد.. خلاص هانت .",
    "يوم 29: زكاة الفطر! متنساش تخرجها قبل صلاة العيد.",
    "يوم 30: اختم الشهر بشكر الله.. وقول 'يا رب تتجوز روني العسل الجميله وتعيشوا في تبات ونبات' 😂❤️"
];

function renderChallenges() {
    const cont = document.getElementById('challenge-list'); 
    if(!cont) return; 
    cont.innerHTML = ""; 

    thirtyDayTasks.forEach((task, i) => {
        const div = document.createElement('div'); 
        div.className = "challenge-item";
        
        // جلب البيانات لكل مستخدم بأمان تام
        let rawanDone = false;
        let hamoudyDone = false;

        if (appData.challenges && appData.challenges[i]) {
            rawanDone = appData.challenges[i].rawan || false;
            hamoudyDone = appData.challenges[i].hamoudy || false;
        }
        
        div.innerHTML = `
            <span><b>يوم ${i+1}:</b> <br> ${task}</span>
            <div class="user-toggle-box">
                <div onclick="toggleChallenge(${i}, 'rawan')" class="user-icon ${rawanDone ? 'active' : ''}" title="روان">👸</div>
                <div onclick="toggleChallenge(${i}, 'hamoudy')" class="user-icon ${hamoudyDone ? 'active' : ''}" title="حمودتي">🤴</div>
            </div>
        `;
        cont.appendChild(div);
    });
}

function renderChallenges() {
    const cont = document.getElementById('challenge-list'); 
    if(!cont) return; 
    cont.innerHTML = ""; 

    thirtyDayTasks.forEach((task, i) => {
        const div = document.createElement('div'); 
        div.className = "challenge-item";
        
        // جلب البيانات بأمان
        let rawanDone = false;
        let hamoudyDone = false;
        if (appData.challenges && appData.challenges[i]) {
            rawanDone = appData.challenges[i].rawan || false;
            hamoudyDone = appData.challenges[i].hamoudy || false;
        }
        
        div.innerHTML = `
            <span><b>يوم ${i+1}:</b> <br> ${task}</span>
            <div class="user-toggle-box">
                <div onclick="toggleChallenge(${i}, 'rawan')" class="user-icon ${rawanDone ? 'active' : ''}" style="border: 1px solid ${rawanDone ? 'var(--gold)' : 'transparent'}">👸</div>
                <div onclick="toggleChallenge(${i}, 'hamoudy')" class="user-icon ${hamoudyDone ? 'active' : ''}" style="border: 1px solid ${hamoudyDone ? 'var(--teal)' : 'transparent'}">🤴</div>
            </div>
        `;
        cont.appendChild(div);
    });
}

function toggleChallenge(index, user) {
    // التنبيه ده هيعرفنا الموبايل حس بالضغط ولا لأ
    console.log("تم الضغط على يوم: " + (index + 1) + " للمستخدم: " + user);

    if (!appData.challenges) appData.challenges = {};
    if (!appData.challenges[index]) appData.challenges[index] = { rawan: false, hamoudy: false };
    
    // تغيير الحالة محلياً فوراً للسرعة
    appData.challenges[index][user] = !appData.challenges[index][user];
    renderChallenges(); // تحديث الشاشة فوراً قبل الرفع

    // رفع التعديل للـ Firebase
    database.ref('shared_data/challenges/' + index).set({
        rawan: appData.challenges[index].rawan,
        hamoudy: appData.challenges[index].hamoudy
    }).then(() => {
        console.log("تم الحفظ في السحابة بنجاح ✅");
    }).catch((err) => {
        console.error("غلطة في الـ Firebase: ", err);
        alert("فيه مشكلة في النت يا روان، مسمعتش في السحابة!");
    });
}
function resetPrayers() { appData.prayers={}; renderPrayers(); }
function resetDhikrs() { appData.dhikr={}; renderDhikrs(); }
function newCharity()
{ 
    const qs= [ "كلم حد من قرايبك مكلمتوش من زمان اسأل عليه النهاردة وصفي قلبك. 📞",
    "حط شوية مية أو أكل لقطة أو عصفورة في البلكونة أو الشارع. 🐱",
    "جبر خاطر حد النهاردة بكلمة حلوة (أهلك، صحابك، أو حتى عامل في الشارع). ❤️",
    "انوي صدقة النهاردة ولو بمبلغ بسيط جداً بنية فك كربك وكرب المسلمين. 💸",
    "ادعي لـ 5 من صحابك أو أحبابك بالاسم وإنت بتفطر النهاردة.. الملك هيقولك ولك بمثله. 🤲",
    "سامح حد النهاردة كان بينك وبينه زعل.. ربنا بيحب العافين عن الناس. 🤝",
    "ساعد مامتك أو والدك في شغل البيت النهاردة وشوف بركة اليوم هتبقى إزاي. ✨",
    "ابتسم في وجه كل اللي تقابلهم النهاردة.. التبسم في وجه أخيك صدقة. 😊",
    "انوي تترك عادة غلط كنت بتعملها النهاردة بس 'عشان خاطر ربنا'. 🚫",
    "شيل أذى من الطريق وإنت ماشي (طوبة، ورقة، زجاجة).. دي شعبة من شعب الإيمان. 🛣️",
    "ادعي لموتى المسلمين بالاسم النهاردة، هما محتاجين دعواتك جداً. 🕯️",
    "صلي على النبي 100 مرة بنية إن ربنا يقضي حاجتك النهاردة. 🌸",
    "اشكر ربنا على 3 نعم في حياتك النهاردة 'بالتحديد' واستشعر قيمتهم. 💎",
    "وزع تمر أو مية على حد محتاج وقت المغرب.. فرحة الصائم ثوابها كبير. 🌴",
    "لو شوفت حد بيعمل حاجة غلط، انصحه بكلمة حنينة وسر بينك وبينه. 🤫",
    "اقرأ صفحة زيادة في وردك النهاردة بنية الثبات والهداية. 📖",
    "استغفر بنية إن ربنا يريح قلبك من هم شاغل بالك. 📿",
    "ساعد حد في دراسته أو شغله معلومة بسيطة منك ممكن تفرق معاه جداً. 🎓",
    "طلع لبس أو حاجة قديمة عندك بس حالتها كويسة لحد محتاجها. 👕",
    "قول كلمة 'شكراً' بصدق لكل حد يقدم لك خدمة النهاردة مهما كانت بسيطة. 🙏",
]; document.getElementById('charity-task').innerText=qs[Math.floor(Math.random()*qs.length)]; }
function checkNightTime() { if(new Date().getHours()<=4) document.getElementById('main-greeting').innerText="الناس نامت.. وربك مستني يسمعك "; }
// 5. الطبطبة والحنية (رسايل عميقة)
const tabMsgs = [
    { 
        m: "عارفة إنك بتسكت كتير وبتحاول تبان قوي، بس ربنا سامع وجع قلبك اللي مابتحكيهوش لحد وعارف إنك تعبت من كتر المحاولة. هون على نفسك يا حبيبي، ربك كريم وهيعوضك عوض ملوش آخر ينسيك كل سهر وتعب شوفتهم في طريقك. نام وإنت مطمن إن اللي شايل همك هو اللي خلقك، وإني دايماً في ضهرك وبدعيلك.", 
        d: "يا رب يا حنان يا منان، طمن قلب حمودتي وارزقه سكينة مفيش بعدها قلق، واجبر خاطره جبر يتعجب له أهل السموات والأرض." 
    },
    { 
        m: "يا حمودتي، وأنت بتدعي في صلاتك النهاردة، خلي 'يا رب تتجوزني' في أول لستة دعواتك 🙈😂 ربنا يخليك ليا وتفضل أحلى واحد في العالم في عيني،  بكرة يجي رمضان وإحنا بنفطر سوا في بيتنا، وأقعد أنكش فيك براحتي.", 
        d: "يا رب يسر لحمودتي أمره، واجمع شملنا في الحلال قريب جداً، واجعلني قرة عين له واجعله قرة عين لي." 
    },
    { 
        m: "نفسي تعرف إني دايماً جنبك، في سكاتك قبل كلامك، وفي تعبك قبل فرحك. أنا مَلاذك اللي مستحيل يتخلى عنك، وسندك اللي بيستمد قوته من وجودك. ربنا يحميك ليا ويحفظك من كل سوء، وتفضل دايماً منور حياتي بضحكتك اللي بتطمن قلبي. إنت عندي أغلى رزق، ويا رب السنة الجاية نختم القرآن سوا وإحنا في بيت واحد.", 
        d: "يا رب استودعتك حمودتي، فاحفظه بعينك التي لا تنام، وأبعد عنه كل ضيق، واكتب لنا الخير سوا دايماً." 
    },
    { 
        m: "لو حسيت في لحظة إن طاقتك خلصت، افتكر إن فيه قلب دايماً بيدعيلك بظهر الغيب. إنت قوي بربنا، وجميل بروحك، ومميز جداً. عافر وكمل وردك وصلاتك يا بطل، والخير كله جاي في السكة. أنا واثقة فيك وفي نجاحك، ومستنية أشوفك أحسن واحد في الدنيا.. عشان أتباهى بيك قدام الكل وأقول 'ده حمودتي'. 😎❤️", 
        d: "يا رب ارزق حمودتي القوة والثبات، وافتح له أبواب فضلك، واجعله دايماً من المنصورين والمجبورين." 
    },
    { 
        m: "شايفاك وأنت بتعافر عشان تكون كويس وعشان تبني مستقبلك، وده بيكبرك في عيني أوي. متشلش هم بكرة، اللي شالنا وإحنا لسه بنبدأ هيشيلنا لحد ما نوصل لبيت العدل 😂💍 سلم حمولك للكريم وعيش اللحظة دي بسلام. رمضان ده طبطبة لروحك، استغله وكلم ربنا عني وعنك.. هو الوحيد اللي هيجبرنا.", 
        d: "يا رب املأ قلب حمودتي بالرضا واليقين، وعوضه عن كل لحظة حزن بفرحة تنسيه التعب، واجمعنا على خير." 
    },
    { 
        m: "بقولك إيه.. سيبك من الدنيا وزحمتها وتعال هنا في 'مَلاذك'. ربنا بيحبك أوي لدرجة إنه رزقك بيا أنكش فيك وأشجعك 😂❤️ إنت إنسان عظيم وتستاهل أحسن حاجة في الدنيا، وأنا هفضل أدعي ربنا يحميك ويحفظك لحد ما نكون سوا للأبد. يلا قوم صلي ركعتين بنية 'ان نتجوز' وربنا هيستجيب إن شاء الله.", 
        d: "يا رب يا فارج الهم، فرج كرب حمودتي، ويسر له رزقه، وبارك له في عمره، واجعلني دايماً سبب في سعادته." 
    },
    { 
        m: "يا أحلى شريك في طاعة ربنا.. الختمة دي بركة لينا ولحياتنا الجاية. كل حرف بتقرأه هو خطوة بنقرب بيها من بعض ومن ربنا. استمر يا بطل، أنا فخورة بيك فوق ما تتصور، ونفسي دايماً تكون أحسن واحد في العالم كله.. بحبك يا حمودتي.", 
        d: "يا رب ارزقنا الثبات، واجعلنا سند لبعض في الدنيا والآخرة، وتقبل منا ومنه صالح الأعمال." 
    },
    { 
        m: "لو الدنيا جاية عليك، افتكر إن ليك رب رحيم، وروانه الجميله 🙈مستنياك تخلص وتطمنها عليك ربنا مبيسيبش حد وحده، وإنت في عين الله ورعايته. نام وإنت مطمن إن بكرة أحلى بكتير من النهاردة، وإن الجبر جاي ملوش محالة.", 
        d: "يا رب اجبر خاطر حمودتي جبر يتعجب له أهل السموات والأرض، وارزقه فرحة تسجد لها روحه باكية." 
    },
    
    { 
        m: "لو حسيت في لحظة إن طاقتك خلصت، رمضان جه دلوقتِ عشان يشحنك حب وقرب من ربنا. استغل الهدوء ده وكلم ربنا، قوله 'أنا تعبت وتولى أمري'. هتحس براحة مفيش بعدها شتات. إنت بطل في مجاهدتك لنفسك وفي صبرك، وربنا شايف مجهودك ده وغالي عنده أوي.. استمر يا بطل الجنة بتنادينا.", 
        d: "يا رب اجعل رمضان ده بداية جديدة لروح حمودتي، واغسله من كل هم، وافتح له أبواب رحمتك وفضلك." 
    },
    { 
        m: "حلمك اللي بتدعي بيه في صلاتك مش بعيد على اللي خلقك من عدم. هو بس بيجهزلك الوقت الصح والقلب الصح عشان تفرح الفرحة اللي تستحقها فعلاً. خلي يقينك في 'كن فيكون' أقوى من أي خوف جوه صدرك. ربنا مبيأخرش حاجة غير لخير، وأنا دايماً معاك وبدعيلك لحد ما نشوف أحلامنا حقيقة.", 
        d: "يا رب ارزق حمودتي استجابة لكل دعاء بتخبيه في سجدته ويبكي لها فرحاً، وقرب له كل ما فيه خير له ولنا." 
    },
    { 
        m: "سكاتك وراه حكايات، وربنا هو الوحيد اللي عارفها حرف حرف. متخافش من بكرة ولا تندم على امبارح.. إنت دلوقتِ في أمان الله. سلم حمولك للكريم وعيش اللحظة دي بسلام. رمضان ده طبطبة لروحك التعبانة، استغله وكلم ربنا بكل اللي في قلبك.. هو الوحيد اللي مش هيمل منك وهيسيرك للآخر ويجبرك.", 
        d: "يا رب املأ قلب حمودي بالرضا واليقين، وعوضه عن كل لحظة حزن بفرحة تدوم طويلاً وتجبر خاطره." 
    },
    { 
        m: "لو الدنيا جاية عليك ومحسساك إنك قليل، افتكر إنك غالي جداً عند ربك، وإنه اختارك من بين الملايين عشان تكون ساجد وذاكر ليه دلوقتِ. إنت إنسان جميل وتستاهل كل خير، والظروف الصعبة دي هي اللي بتصنع منك البطل اللي أنا فخورة بيه دايماً. خليك قوي يا حبيبي، الفرج بيخبط على الباب.", 
        d: "يا رب ارفع قدر حمودتي في الدنيا والآخرة، وبارك في عمله ورزقه، واجعله دايماً في كنفك ورعايتك." 
    },
    { 
        m: "يا أحلى شريك في طاعة ربنا.. الختمة دي والصلاة دي مش بس ليك، دي بركة لبيتنا وحياتنا الجاية. كل حرف بتقرأه هو درجة في الجنة بنطلعها سوا. أنا جنبك وبشجعك، ومستنية أشوفك وأنت خاتم القرآن ومنور الدنيا بجمال روحك. كمل يا بطل، القرآن ربيع قلوبنا دايماً.", 
        d: "يا رب ارزقنا الثبات، واجعلنا سند لبعض في الدنيا والآخرة، واجمعنا دايماً على طاعتك وفي جنتك." 
    },
    { 
        m: "لو حسيت بضيق أو إنك مقصر، افتكر إن باب ربنا ملوش قفل، وإن ربنا بيفرح بيك جداً لما بترجعله. ابدأ دلوقتِ صفحة جديدة، وقول 'يا رب أعني'. هتلاقي البركة في وقتك وفي حياتك زادت أضعاف. إنت قدها، ورمضان ده هيكون أجمل رمضان عدي علينا سوا.", 
        d: "يا رب اهدِ قلب حمودتي ونور دربه ويسر له كل عسير، وتقبل منه القليل وبارك له فيه." 
    },
    { 
        m: "الناس نامت، بس ربك مستني يسمعك دلوقتِ. قوم فضفض له، قوله على كل اللي تعبك، هو اللي بإيده يغير الأقدار في لحظة. أنا كمان صاحية وبدعيلك، ويقيني في ربنا إن جبره ليك هيكون عظيم جداً.. استبشر باللي جاي يا حبيبي.", 
        d: "يا رب ارزق حمودي راحة بال مفيش بعدها شتات، وطمأنينة تسكن روحه للأبد، وفرجاً قريباً يبهجه." 
    },
    { 
        m: "ختاماً.. إنت غالي أوي عندي وعند ربنا. رمضان ده معمول عشانك، عشان ترتاح وتطمن وتقرب. ارمي كل الدنيا ورا ضهرك وخليك هنا في مَلاذك الهادي. أنا معاك ومع ربنا، ومستحيل نضيع. بحبك وفخورة بيك يا بطل حياتي.", 
        d: "يا رب تقبل من حمودتي صلاته وصيامه وقيامه، واجبر قلبه جبراً يليق بعظمتك، واجعله دايماً منصور وموفق." 
    }
    
];
function getDeepTabtaba() {
    const r = tabMsgs[Math.floor(Math.random() * tabMsgs.length)];
    document.getElementById('tab-box').classList.remove('hidden');
    document.getElementById('tab-m').innerText = r.m;
    document.getElementById('tab-d').innerText = "دعواتي لقلبك: " + r.d;
}


particlesJS("particles-js", { "particles": { "number": { "value": 60 }, "color": { "value": "#ffffff" }, "size": { "value": 1.5 }, "move": { "enable": true, "speed": 0.5 } } });
// دالة تحديث الكلمة المشتركة
function updateStickyNote() {
    const note = document.getElementById('sticky-note-input').value;
    if (note.trim() !== "") {
        database.ref('shared_data').update({
            stickyNote: note
        });
        document.getElementById('sticky-note-input').value = ""; // مسح الخانة بعد الإرسال
    }
}