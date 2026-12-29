const KEY = "notes-draft";
const editor = document.querySelector(".notes");
const list = document.querySelector("#list");
const statusBox = document.querySelector("#status");
const nameBox = document.querySelector("#title");

let note = { id: null, text: "", dirty: false };
let busy = false;

const say = (message) => { statusBox.textContent = message; };


function keep() {
    try {
        localStorage.setItem(KEY, JSON.stringify(note));
    } catch {
        say("Browser storage is full: press Save");
    }
}

function restore() {
    try {
        note = JSON.parse(localStorage.getItem(KEY)) || note;
    } catch {  }
    editor.value = note.text;
    nameBox.value = note.title || "";
    say(note.dirty ? "Draft (not saved)" : "");
}
function show(id, text, title = "") {
    note = { id, text, title, dirty: false };
    editor.value = text;
    nameBox.value = title;
    keep();
}


async function api(url, method = "GET", body) {
    const response = await fetch(url, {
        method,
        headers: body ? { "Content-Type": "application/json" } : {},
        body: body ? JSON.stringify(body) : undefined,
    });
    if (!response.ok) {
        const error = new Error("Request failed (" + response.status + ")");
        error.status = response.status;
        throw error;
    }
    return response.status === 204 ? null : response.json();
}

async function save() {
    if (!editor.value.trim()) return say("Nothing to save");
    const body = { title: nameBox.value.trim(), content: editor.value };
    let result;
    try {
        result = await api(note.id ? "/notes/" + note.id : "/notes", note.id ? "PUT" : "POST", body);
    } catch (error) {
        if (error.status !== 404) throw error;
        result = await api("/notes", "POST", body); 
    }
    show(result.id, body.content, result.title);
    say("Saved");
}


async function saveChanges() {
    if (note.dirty && editor.value.trim()) await save();
}

async function openList() {
    const notes = await api("/notes");
    const ul = list.querySelector("ul");
    ul.replaceChildren();
    if (!notes.length) ul.textContent = "No saved notes yet";
    for (const item of notes) {
        const row = document.createElement("li");
        const pick = document.createElement("button");
        const remove = document.createElement("button");
        pick.textContent = item.title;
        remove.textContent = "Delete";
        pick.onclick = () => run(async () => {
            await saveChanges();
            const found = await api("/notes/" + item.id);
            show(found.id, found.content);
            list.close();
            say("");
        });
        remove.onclick = () => run(async () => {
            if (!confirm('Delete "' + item.title + '"?')) return;
            await api("/notes/" + item.id, "DELETE");
            if (note.id === item.id) show(null, "");
            row.remove();
        });
        row.append(pick, remove);
        ul.append(row);
    }
    list.showModal();
}

nameBox.addEventListener("input", () => {
    note.title = nameBox.value;
    note.dirty = true;
    say("Draft (not saved)");
    keep();
});



async function run(action) {
    if (busy) return;
    busy = true;
    editor.readOnly = true;
    try {
        await action();
    } catch (error) {
        list.close();
        say("Failed, your draft is still here");
        console.error(error);
    } finally {
        busy = false;
        editor.readOnly = false;
        nameBox.readOnly = true;
    }
}

editor.addEventListener("input", () => {
    note.text = editor.value;
    note.dirty = true;
    say("Draft (not saved)");
    keep();
});

document.querySelector("#save").onclick = () => run(save);
document.querySelector("#open").onclick = () => run(openList);
document.querySelector("#new").onclick = () => run(async () => {
    await saveChanges();
    show(null, "");
    say("New note");
    editor.focus();
});
document.querySelector("#close").onclick = () => run(async () => {
    if (note.dirty && editor.value.trim() && !confirm("Close and discard unsaved changes?")) return;
    show(null, "");
    say("Closed");
});

document.addEventListener("keydown", (event) => {
    if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === "s") {
        event.preventDefault();
        run(save);
    }
});

window.addEventListener("storage", restore); 