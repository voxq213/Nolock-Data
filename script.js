import { initializeApp } from 'https://www.gstatic.com/firebasejs/10.6.0/firebase-app.js';
import {
  getDatabase,
  ref,
  set,
  remove,
  onValue,
} from 'https://www.gstatic.com/firebasejs/10.6.0/firebase-database.js';

const STORAGE_KEY = 'nolock-admin-data';
const form = document.getElementById('entry-form');
const emailInput = document.getElementById('email');
const credentialInput = document.getElementById('credential');
const discordUserInput = document.getElementById('discordUser');
const notesInput = document.getElementById('notes');
const tableBody = document.getElementById('entry-table');
const searchInput = document.getElementById('search');
const clearButton = document.getElementById('clear-storage');
const exportButton = document.getElementById('export-json');
const showFormButton = document.getElementById('show-form');
const modalOverlay = document.getElementById('modal-overlay');
const modalContainer = document.getElementById('modal-container');
const closeModalButton = document.getElementById('close-modal');
const authOverlay = document.getElementById('auth-overlay');
const authPasswordInput = document.getElementById('auth-password');
const authSubmitButton = document.getElementById('auth-submit');
const authError = document.getElementById('auth-error');

const AUTH_PASSWORD = 'nolock#J6w@R1kN';

const firebaseConfig = {
  apiKey: 'AIzaSyDHoyskmrDsWndx2WTwI3lL9KGiBYhRhVQ',
  authDomain: 'nolockdata.firebaseapp.com',
  databaseURL: 'https://nolockdata-default-rtdb.firebaseio.com',
  projectId: 'nolockdata',
  storageBucket: 'nolockdata.firebasestorage.app',
  messagingSenderId: '61766631143',
  appId: '1:61766631143:web:7c6a0db706687f340bec42',
};

const useFirebase = true;
let database;
let entriesRef;

if (useFirebase) {
  const app = initializeApp(firebaseConfig);
  database = getDatabase(app);
  entriesRef = ref(database, 'entries');
}

let entries = [];
let editingId = null;
let searchTimeout = null;

// Debounce function for search optimization
function debounce(func, delay) {
  return function (...args) {
    clearTimeout(searchTimeout);
    searchTimeout = setTimeout(() => func(...args), delay);
  };
}

function loadEntries() {
  if (useFirebase) {
    onValue(
      entriesRef,
      (snapshot) => {
        const data = snapshot.val();
        entries = data ? Object.values(data) : [];
        renderEntries();
      },
      (error) => {
        console.error('Firebase read failed:', error);
        alert('No se pudo leer la base de datos. Revisa las reglas de Firebase.');
      }
    );
    return;
  }

  const stored = localStorage.getItem(STORAGE_KEY);
  entries = stored ? JSON.parse(stored) : [];
}

function saveEntries() {
  if (!useFirebase) {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(entries));
  }
}

function renderEntries() {
  const query = searchInput.value.trim().toLowerCase();
  const filtered = query
    ? entries.filter((entry) => {
        return (
          entry.email.toLowerCase().includes(query) ||
          entry.credentialName.toLowerCase().includes(query) ||
          entry.discordUser.toLowerCase().includes(query) ||
          entry.notes.toLowerCase().includes(query)
        );
      })
    : entries;

  tableBody.innerHTML = '';
  if (filtered.length === 0) {
    tableBody.innerHTML = '<tr><td colspan="5">No records found.</td></tr>';
    return;
  }

  const fragment = document.createDocumentFragment();
  filtered.forEach((entry) => {
    const row = document.createElement('tr');
    const credentialCell = entry.credentialData 
      ? `<img src="${entry.credentialData}" alt="Credential" class="credential-img" data-id="${entry.id}" style="cursor: pointer;">`
      : '<span>No image</span>';
    
    row.innerHTML = `
      <td>${entry.email}</td>
      <td class="credential-cell">${credentialCell}</td>
      <td>${entry.discordUser}</td>
      <td>${entry.notes || '-'}</td>
      <td>
        <button class="action-btn" type="button" data-id="${entry.id}" data-action="edit">Edit</button>
        <button class="action-btn delete" type="button" data-id="${entry.id}" data-action="delete">Delete</button>
      </td>
    `;
    fragment.appendChild(row);
  });
  tableBody.appendChild(fragment);
}

function resetForm() {
  form.reset();
  editingId = null;
}

function getDuplicateError(email, discordUser, ignoreId = null) {
  const normalizedEmail = email.toLowerCase();
  const normalizedDiscord = discordUser.toLowerCase();

  const emailExists = entries.find(
    (entry) => entry.id !== ignoreId && entry.email.toLowerCase() === normalizedEmail
  );
  if (emailExists) {
    return 'Este Gmail ya está registrado.';
  }

  const discordExists = entries.find(
    (entry) => entry.id !== ignoreId && entry.discordUser.toLowerCase() === normalizedDiscord
  );
  if (discordExists) {
    return 'Este Discord user ya está registrado.';
  }

  return '';
}

function addEntry(entry) {
  if (useFirebase) {
    set(ref(database, `entries/${entry.id}`), entry).catch((error) => {
      console.error('Firebase write failed:', error);
      alert('No se pudo guardar el registro. Revisa las reglas de Firebase.');
    });
    return;
  }

  entries.unshift(entry);
  saveEntries();
  renderEntries();
}

function updateEntry(updated) {
  if (useFirebase) {
    set(ref(database, `entries/${updated.id}`), updated).catch((error) => {
      console.error('Firebase update failed:', error);
      alert('No se pudo actualizar el registro. Revisa las reglas de Firebase.');
    });
    return;
  }

  entries = entries.map((entry) => (entry.id === updated.id ? updated : entry));
  saveEntries();
  renderEntries();
}

function removeEntry(id) {
  if (useFirebase) {
    remove(ref(database, `entries/${id}`)).catch((error) => {
      console.error('Firebase delete failed:', error);
      alert('No se pudo borrar el registro. Revisa las reglas de Firebase.');
    });
    return;
  }

  entries = entries.filter((entry) => entry.id !== id);
  saveEntries();
  renderEntries();
}

function fillFormForEdit(entry) {
  emailInput.value = entry.email;
  discordUserInput.value = entry.discordUser;
  notesInput.value = entry.notes;
  editingId = entry.id;
  toggleModal(true);
}

function toggleModal(open = true) {
  if (open) {
    modalContainer.classList.remove('hidden');
    modalOverlay.classList.remove('hidden');
    document.body.style.overflow = 'hidden';
    // Focus on first input for better accessibility
    setTimeout(() => emailInput.focus(), 100);
  } else {
    modalContainer.classList.add('hidden');
    modalOverlay.classList.add('hidden');
    document.body.style.overflow = 'auto';
    resetForm();
  }
}

function saveEntry(entry) {
  if (editingId) {
    updateEntry(entry);
  } else {
    addEntry(entry);
  }
  resetForm();
  toggleModal(false);
}

function closeAuthGate() {
  authOverlay.classList.add('hidden');
  document.body.style.overflow = 'auto';
}

function openAuthGate() {
  authOverlay.classList.remove('hidden');
  document.body.style.overflow = 'hidden';
  authPasswordInput.focus();
}

function isAuthenticated() {
  return sessionStorage.getItem('nolock-authenticated') === 'true';
}

function authenticate() {
  if (authPasswordInput.value === AUTH_PASSWORD) {
    sessionStorage.setItem('nolock-authenticated', 'true');
    authError.textContent = '';
    closeAuthGate();
    return;
  }

  authError.textContent = 'Contraseña incorrecta.';
  authPasswordInput.value = '';
  authPasswordInput.focus();
}

// Event listeners
form.addEventListener('submit', (event) => {
  event.preventDefault();

  const email = emailInput.value.trim();
  const discordUser = discordUserInput.value.trim();
  const duplicateError = getDuplicateError(email, discordUser, editingId);
  if (duplicateError) {
    alert(duplicateError);
    return;
  }

  const baseEntry = {
    id: editingId || Date.now().toString(),
    email,
    discordUser,
    notes: notesInput.value.trim(),
  };

  const file = credentialInput.files[0];
  if (file) {
    const reader = new FileReader();
    reader.onload = () => {
      const entry = {
        ...baseEntry,
        credentialName: file.name,
        credentialData: reader.result,
      };
      saveEntry(entry);
    };
    reader.readAsDataURL(file);
  } else if (editingId) {
    const existing = entries.find((entry) => entry.id === editingId);
    const entry = {
      ...baseEntry,
      credentialName: existing?.credentialName || 'Uploaded',
      credentialData: existing?.credentialData || '',
    };
    saveEntry(entry);
  } else {
    alert('Please attach a credential image.');
  }
});

// Optimize search with debounce
const debouncedRender = debounce(renderEntries, 200);
searchInput.addEventListener('input', debouncedRender);

showFormButton.addEventListener('click', () => {
  toggleModal(true);
});

authSubmitButton.addEventListener('click', authenticate);
authPasswordInput.addEventListener('keydown', (event) => {
  if (event.key === 'Enter') {
    authenticate();
  }
});

closeModalButton.addEventListener('click', () => {
  toggleModal(false);
});

modalOverlay.addEventListener('click', (e) => {
  // Only close if clicking on the overlay itself, not content
  if (e.target === modalOverlay) {
    toggleModal(false);
  }
});

clearButton.addEventListener('click', () => {
  if (confirm('Delete all saved records?')) {
    entries = [];
    saveEntries();
    renderEntries();
  }
});

exportButton.addEventListener('click', () => {
  const dataStr = JSON.stringify(entries, null, 2);
  const blob = new Blob([dataStr], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = 'nolock-registros.json';
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
});

tableBody.addEventListener('click', (event) => {
  const target = event.target;
  const id = target.dataset.id;
  const action = target.dataset.action;
  if (!id || !action) return;

  const entry = entries.find((item) => item.id === id);
  if (!entry) return;

  if (action === 'edit') {
    fillFormForEdit(entry);
  }

  if (action === 'delete') {
    if (confirm('Delete this record?')) {
      removeEntry(id);
    }
  }
});

// Prevent close modal on form click
form.addEventListener('click', (e) => {
  e.stopPropagation();
});

// Image preview modal
tableBody.addEventListener('click', (event) => {
  const image = event.target.closest('.credential-img');
  if (!image) return;

  const existingModal = document.querySelector('.image-modal');
  if (existingModal) {
    existingModal.remove();
  }

  const imgModal = document.createElement('div');
  imgModal.className = 'image-modal';
  imgModal.innerHTML = `
    <div class="image-modal-content">
      <button class="image-modal-close" type="button">×</button>
      <img src="${image.src}" alt="Credential Image" class="image-modal-img">
    </div>
  `;

  document.body.appendChild(imgModal);
  document.body.style.overflow = 'hidden';

  const closeImageModal = () => {
    imgModal.classList.remove('active');
    document.body.style.overflow = 'auto';
    document.removeEventListener('keydown', onEscape);
    setTimeout(() => imgModal.remove(), 200);
  };

  const onEscape = (e) => {
    if (e.key === 'Escape') {
      closeImageModal();
    }
  };

  const closeBtn = imgModal.querySelector('.image-modal-close');
  closeBtn.addEventListener('click', closeImageModal);

  imgModal.addEventListener('click', (e) => {
    if (e.target === imgModal) {
      closeImageModal();
    }
  });

  document.addEventListener('keydown', onEscape);
  setTimeout(() => imgModal.classList.add('active'), 10);
});

if (isAuthenticated()) {
  closeAuthGate();
} else {
  openAuthGate();
}

// Initialize
loadEntries();
renderEntries();
