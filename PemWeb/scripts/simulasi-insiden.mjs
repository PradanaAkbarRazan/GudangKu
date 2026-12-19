const base = "http://127.0.0.1:3000";
const results = [];

for (let i = 0; i < 5; i++) {
  const response = await fetch(`${base}/api/auth/sign-in/email`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ email: "kks-demo@example.invalid", password: "wrong-demo-password" }),
  });
  results.push(["DET-01 login gagal", response.status]);
}
for (let i = 0; i < 5; i++) {
  const response = await fetch(`${base}/api/v1/pengguna`);
  results.push(["DET-02 akses tanpa sesi", response.status]);
}
for (let i = 0; i < 3; i++) {
  const response = await fetch(`${base}/api/v1/barang?halaman=-1`);
  results.push(["DET-03 kueri tidak valid", response.status]);
}
for (const [scenario, status] of results) console.log(`${scenario}: HTTP ${status}`);
console.log("Synthetic requests completed; classify each resulting alert from the central log before recording TP/FP.");
