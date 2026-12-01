// เชื่อมต่อ Supabase
const supabaseClient = supabase.createClient(SUPABASE_CONFIG.URL, SUPABASE_CONFIG.ANON_KEY);

// ตัวแปรเก็บสถานะปฏิทินและข้อมูลกิจกรรม
let currentUser = null;
let currentDate = new Date();
let allActivities = [];
let joinedActivityIds = new Set();

const thaiMonths = [
  "มกราคม", "กุมภาพันธ์", "มีนาคม", "เมษายน", "พฤษภาคม", "มิถุนายน",
  "กรกฎาคม", "สิงหาคม", "กันยายน", "ตุลาคม", "พฤศจิกายน", "ธันวาคม"
];

// สลับแท็บ Login / Register
function switchTab(tab) {
  document.getElementById('login-form').classList.toggle('hidden', tab !== 'login');
  document.getElementById('register-form').classList.toggle('hidden', tab !== 'register');
  document.getElementById('tab-login').classList.toggle('active', tab === 'login');
  document.getElementById('tab-register').classList.toggle('active', tab === 'register');
}

// ตรวจสอบสิทธิ์การเข้าถึงหน้าเว็บ
document.addEventListener('DOMContentLoaded', async () => {
  const { data: { session } } = await supabaseClient.auth.getSession();
  const isCalendarPage = window.location.pathname.includes('calendar.html');

  if (isCalendarPage) {
    if (!session) {
      alert('กรุณาเข้าสู่ระบบก่อนดูปฏิทินกิจกรรม');
      window.location.href = 'index.html';
      return;
    }
    currentUser = session.user;
    await loadUserProfile(currentUser.id);
    await fetchCalendarData();
  } else if (session) {
    window.location.href = 'calendar.html';
  }
});

// จัดการการลงทะเบียน (Register)
const registerForm = document.getElementById('register-form');
if (registerForm) {
  registerForm.addEventListener('submit', async (e) => {
    e.preventDefault();
    const studentStaffId = document.getElementById('reg-id').value;
    const fullName = document.getElementById('reg-name').value;
    const department = document.getElementById('reg-dept').value;
    const email = document.getElementById('reg-email').value;
    const password = document.getElementById('reg-password').value;

    const { data, error } = await supabaseClient.auth.signUp({ email, password });
    if (error) return alert('ลงทะเบียนไม่สำเร็จ: ' + error.message);

    if (data.user) {
      const { error: profileError } = await supabaseClient.from('profiles').insert([{
        id: data.user.id,
        student_staff_id: studentStaffId,
        full_name: fullName,
        department: department,
        email: email
      }]);

      if (profileError) return alert('บันทึกข้อมูลโปรไฟล์ไม่สำเร็จ: ' + profileError.message);
      alert('ลงทะเบียนสำเร็จ! กำลังเข้าสู่ระบบ...');
      window.location.href = 'calendar.html';
    }
  });
}

// จัดการการเข้าสู่ระบบ (Login)
const loginForm = document.getElementById('login-form');
if (loginForm) {
  loginForm.addEventListener('submit', async (e) => {
    e.preventDefault();
    const email = document.getElementById('login-email').value;
    const password = document.getElementById('login-password').value;

    const { error } = await supabaseClient.auth.signInWithPassword({ email, password });
    if (error) return alert('อีเมลหรือรหัสผ่านไม่ถูกต้อง: ' + error.message);

    window.location.href = 'calendar.html';
  });
}

// โหลดข้อมูลโปรไฟล์ผู้ใช้บนแถบเมนู
async function loadUserProfile(userId) {
  const { data } = await supabaseClient
    .from('profiles')
    .select('full_name, department')
    .eq('id', userId)
    .single();

  if (data) {
    document.getElementById('user-display').textContent = `${data.full_name} (${data.department})`;
  } else {
    document.getElementById('user-display').textContent = currentUser.email;
  }
}

// ดึงข้อมูลกิจกรรมทั้งหมด และรายการที่ผู้ใช้กดเข้าร่วมแล้ว
async function fetchCalendarData() {
  const [actRes, regRes] = await Promise.all([
    supabaseClient.from('activities').select('*').order('activity_date', { ascending: true }),
    supabaseClient.from('activity_registrations').select('activity_id').eq('user_id', currentUser.id)
  ]);

  if (actRes.error) {
    alert('ดึงข้อมูลกิจกรรมไม่สำเร็จ: ' + actRes.error.message);
    return;
  }

  allActivities = actRes.data || [];
  joinedActivityIds = new Set((regRes.data || []).map(r => r.activity_id));
  renderCalendar();
}

// วาดตารางช่องปฏิทินรายเดือน
function renderCalendar() {
  const year = currentDate.getFullYear();
  const month = currentDate.getMonth();
  const thaiYear = year + 543;

  document.getElementById('current-month-year').textContent = `${thaiMonths[month]} ${thaiYear}`;

  const firstDayIndex = new Date(year, month, 1).getDay();
  const daysInMonth = new Date(year, month + 1, 0).getDate();
  const today = new Date();

  const calendarDaysEl = document.getElementById('calendar-days');
  calendarDaysEl.innerHTML = '';

  // ช่องว่างก่อนวันที่ 1 ของเดือน
  for (let i = 0; i < firstDayIndex; i++) {
    const emptyCell = document.createElement('div');
    emptyCell.className = 'calendar-cell empty';
    calendarDaysEl.appendChild(emptyCell);
  }

  // สร้างช่องวันที่ 1 ถึงวันสุดท้ายของเดือน
  for (let day = 1; day <= daysInMonth; day++) {
    const cell = document.createElement('div');
    cell.className = 'calendar-cell';

    const isToday = day === today.getDate() && month === today.getMonth() && year === today.getFullYear();
    if (isToday) cell.classList.add('today');

    const dateStr = `${year}-${String(month + 1).padStart(2, '0')}-${String(day).padStart(2, '0')}`;

    const dayHeader = document.createElement('div');
    dayHeader.className = 'day-number';
    dayHeader.innerHTML = `<span>${day}</span>${isToday ? '<span class="today-tag">วันนี้</span>' : ''}`;
    cell.appendChild(dayHeader);

    // ค้นหากิจกรรมที่ตรงกับวันที่นี้
    const dayEvents = allActivities.filter(act => act.activity_date === dateStr);
    dayEvents.forEach(act => {
      const isJoined = joinedActivityIds.has(act.id);
      const chip = document.createElement('div');
      chip.className = `event-chip ${isJoined ? 'joined' : ''}`;
      chip.innerHTML = `${isJoined ? '✅ ' : '📌 '}${act.activity_name}`;
      chip.onclick = () => openActivityModal(act);
      cell.appendChild(chip);
    });

    calendarDaysEl.appendChild(cell);
  }
}

function changeMonth(step) {
  currentDate.setMonth(currentDate.getMonth() + step);
  renderCalendar();
}

function goToToday() {
  currentDate = new Date();
  renderCalendar();
}

// เปิดหน้าต่างรายละเอียดกิจกรรมและปุ่มกดเข้าร่วม
function openActivityModal(activity) {
  const isJoined = joinedActivityIds.has(activity.id);
  const formattedDate = new Date(activity.activity_date).toLocaleDateString('th-TH', {
    year: 'numeric', month: 'long', day: 'numeric'
  });

  document.getElementById('modal-title').textContent = activity.activity_name;
  document.getElementById('modal-date').textContent = formattedDate;
  document.getElementById('modal-location').textContent = activity.location;
  document.getElementById('modal-status').textContent = activity.status;
  document.getElementById('modal-desc').textContent = activity.description || 'ไม่มีรายละเอียดเพิ่มเติม';

  const statusText = document.getElementById('join-status-text');
  const joinBtn = document.getElementById('join-btn');

  if (isJoined) {
    statusText.textContent = '✅ คุณลงทะเบียนเข้าร่วมกิจกรรมนี้แล้ว';
    statusText.style.color = '#059669';
    joinBtn.textContent = 'ยกเลิกการเข้าร่วม';
    joinBtn.className = 'btn btn-joined';
    joinBtn.onclick = () => toggleJoinActivity(activity.id, true);
  } else {
    statusText.textContent = 'ยังไม่ได้ลงทะเบียนเข้าร่วม';
    statusText.style.color = '#6b7280';
    joinBtn.textContent = '+ กดเข้าร่วมกิจกรรม';
    joinBtn.className = 'btn';
    joinBtn.onclick = () => toggleJoinActivity(activity.id, false);
  }

  document.getElementById('activity-modal').classList.remove('hidden');
}

function closeModal() {
  document.getElementById('activity-modal').classList.add('hidden');
}

function closeModalOnOutside(e) {
  if (e.target.id === 'activity-modal') closeModal();
}

// บันทึก / ยกเลิกการเข้าร่วมกิจกรรมลง Supabase
async function toggleJoinActivity(activityId, currentlyJoined) {
  const joinBtn = document.getElementById('join-btn');
  joinBtn.disabled = true;
  joinBtn.textContent = 'กำลังบันทึก...';

  if (currentlyJoined) {
    const { error } = await supabaseClient
      .from('activity_registrations')
      .delete()
      .eq('activity_id', activityId)
      .eq('user_id', currentUser.id);

    if (error) {
      alert('ยกเลิกไม่สำเร็จ: ' + error.message);
    } else {
      joinedActivityIds.delete(activityId);
    }
  } else {
    const { error } = await supabaseClient
      .from('activity_registrations')
      .insert([{ activity_id: activityId, user_id: currentUser.id }]);

    if (error) {
      alert('ลงทะเบียนเข้าร่วมไม่สำเร็จ: ' + error.message);
    } else {
      joinedActivityIds.add(activityId);
      alert('ลงทะเบียนเข้าร่วมกิจกรรมเรียบร้อยแล้ว!');
    }
  }

  joinBtn.disabled = false;
  renderCalendar();
  const updatedAct = allActivities.find(a => a.id === activityId);
  if (updatedAct) openActivityModal(updatedAct);
}

// ออกจากระบบ (Logout)
async function logout() {
  await supabaseClient.auth.signOut();
  window.location.href = 'index.html';
}
