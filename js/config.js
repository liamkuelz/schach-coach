// Hier kannst du das Geschenk persönlich machen. Das gilt nur, wenn jemand auf „Bist du Miri?“ mit Ja antwortet.
const miri = {
  personal: true,
  name: 'Miri',             // so spricht der Coach sie an
  chesscomUser: '',         // ihr Chess.com-Benutzername (optional, sonst tippt sie ihn einmal ein)
  from: '',                 // dein Name
  dedication: 'Frohe Weihnachten! Du hast jetzt deinen ganz eigenen Schach-Coach: mich. Schick mir eine Partie, und ich erkläre dir jeden Zug.',
  coachName: 'Liam',
};
// Für alle anderen: kein Name, neutraler Coach, keine Stimme, kein Siegestanz
const everyone = { personal: false, name: '', chesscomUser: '', from: '', dedication: '', coachName: 'Coach' };

// Die Antwort gilt nur für das eine Neuladen direkt danach: Beim nächsten Öffnen wird wieder gefragt
let answer = null;
try { answer = sessionStorage.getItem('miri'); sessionStorage.removeItem('miri'); } catch { /* kein Speicher */ }
export default { ...(answer === '1' ? miri : everyone), answered: answer !== null };
