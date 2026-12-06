// One shared, cached fetch of public/lab.json (the simulated swarm, the SEC data, and the desk / red-team / extractor / attestation sections).
let p = null;
export const loadLab = () => (p ||= fetch(`${import.meta.env.BASE_URL}lab.json`).then((r) => { if (!r.ok) throw new Error(`lab.json: ${r.status}`); return r.json(); }).catch((e) => { p = null; throw e; }));
