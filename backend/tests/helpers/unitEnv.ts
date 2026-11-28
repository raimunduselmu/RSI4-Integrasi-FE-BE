// Diimpor paling awal oleh unit test agar config/env.ts tidak gagal saat .env belum ada.
process.env.JWT_SECRET ??= 'unit-test-secret-minimal-32-karakter-panjang';
