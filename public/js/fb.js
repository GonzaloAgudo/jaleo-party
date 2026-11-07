// Conexión con Firebase (Realtime Database) y reloj sincronizado con el servidor.
import { initializeApp } from 'https://www.gstatic.com/firebasejs/10.12.2/firebase-app.js';
import * as D from 'https://www.gstatic.com/firebasejs/10.12.2/firebase-database.js';

export const firebaseConfig = {
  apiKey: 'AIzaSyB4TRn2Hi3wlkOWsvOqZNWgDaG8Npb9XRo',
  authDomain: 'jaleo-party-gav.firebaseapp.com',
  databaseURL: 'https://jaleo-party-gav-default-rtdb.europe-west1.firebasedatabase.app',
  projectId: 'jaleo-party-gav',
  storageBucket: 'jaleo-party-gav.firebasestorage.app',
  messagingSenderId: '1040936138017',
  appId: '1:1040936138017:web:a8728e9b5d7cf325e1ba60',
};

const app = initializeApp(firebaseConfig);
export const db = D.getDatabase(app);
export const r = (path) => D.ref(db, path);
export { D };

// Diferencia entre el reloj local y el del servidor: permite que todos los
// dispositivos vean un estímulo en el mismo instante y midan reflejos con justicia.
let offset = 0;
D.onValue(r('.info/serverTimeOffset'), (s) => { offset = s.val() || 0; });
export const now = () => Date.now() + offset;
