import { initializeApp } from 'https://www.gstatic.com/firebasejs/11.10.0/firebase-app.js';
import { getAuth, GoogleAuthProvider, signInWithPopup, RecaptchaVerifier, signInWithPhoneNumber, onAuthStateChanged, signOut, signInWithEmailAndPassword, createUserWithEmailAndPassword, updateProfile } from 'https://www.gstatic.com/firebasejs/11.10.0/firebase-auth.js';
import { firebaseConfig } from './firebase-config.js';
const $ = id => document.getElementById(id);
function message(id, text) { const el = $(id); el.textContent = text; el.hidden = !text; }
const app = initializeApp(firebaseConfig);
const auth = getAuth(app);
let confirmation, verifier, busy = false;
onAuthStateChanged(auth, user => window.tsFirebaseState(user, false));
async function run(id, action) {
  if (busy) return;
  busy = true; message(id, '');
  try { await action(); } catch(e) { message(id, e.code || e.message); } finally { busy = false; }
} 
function finish(user) { window.tsFirebaseState(user, true); }
document.addEventListener('click', e => {
  const id = e.target.closest('button')?.id;
  if(id === 'firebaseGoogle') run('socMsg', async () => finish((await signInWithPopup(auth,new GoogleAuthProvider())).user));
  if(id === 'sendOtp') run('socMsg', async () => {
    const phone = $('firebasePhone').value.trim();
    if(!/^\+[1-9]\d{7,14}$/.test(phone)) throw new Error('Enter phone with country code, e.g. +91 followed by 10 digits.');
    confirmation = null;
    if(verifier) verifier.clear();
    verifier = new RecaptchaVerifier(auth,'recaptcha-container',{size:'normal'});
    try { confirmation = await signInWithPhoneNumber(auth,phone,verifier); message('socMsg','OTP requested. Enter the verification code.'); }
    catch(e) { verifier.clear(); verifier = null; throw e; }
  });
  if(id === 'verifyOtp') run('socMsg', async () => {
    if(!confirmation) throw new Error('Request an OTP first.');
    const code = $('firebaseOtp').value.trim();
    if(!/^\d{6}$/.test(code)) throw new Error('Enter the six-digit OTP.');
    const result = await confirmation.confirm(code); confirmation = null; if(verifier) verifier.clear(); verifier = null; $('firebaseOtp').value = ''; finish(result.user);
  });
  if(id === 'signOutBtn') run('socMsg', async () => { await signOut(auth); window.tsFirebaseState(null,false); });
});
$('formSignin').addEventListener('submit', e => { e.preventDefault(); run('siMsg',async () => { const r = await signInWithEmailAndPassword(auth,$('siEmail').value.trim(),$('siPw').value); e.target.reset(); finish(r.user); }); });
$('formSignup').addEventListener('submit', e => { e.preventDefault(); run('suMsg',async () => { const name = $('suName').value.trim(); const pw = $('suPw').value; if(!name || pw.length < 6 || pw !== $('suPw2').value) throw new Error('Enter your name and matching passwords of at least six characters.'); const r = await createUserWithEmailAndPassword(auth,$('suEmail').value.trim(),pw); await updateProfile(r.user,{displayName:name}); e.target.reset(); finish(r.user); }); });
