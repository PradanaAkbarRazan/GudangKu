const target = process.env.TARGET ?? "http://localhost:3000/";
const response = await fetch(target);
const wajib = [
  "content-security-policy",
  "x-content-type-options",
  "referrer-policy",
  "permissions-policy",
];
let gagal = 0;

for (const header of wajib) {
  const ada = response.headers.has(header);
  console.log(`${ada ? "OK    " : "HILANG"} ${header}`);
  if (!ada) gagal++;
}

if (response.headers.has("x-powered-by")) {
  console.log(`BOCOR  x-powered-by: ${response.headers.get("x-powered-by")}`);
  gagal++;
}

process.exit(gagal ? 1 : 0);
