-- ============================================================
-- Tugas 5 - Pengujian append-only AUDIT_LOGS (skenario gagal)
--
-- Setiap blok mencoba UPDATE / DELETE langsung. Hasil yang benar:
-- kedua percobaan DITOLAK dengan error 50010 (trigger) atau 229
-- (permission denied jika dijalankan sebagai user aplikasi), dan
-- jumlah baris serta isi catatan tidak berubah.
-- ============================================================

USE review_kantin;
GO

DECLARE @before INT = (SELECT COUNT(*) FROM dbo.AUDIT_LOGS);
DECLARE @sampleId INT = (SELECT MAX(id) FROM dbo.AUDIT_LOGS);
PRINT CONCAT('Jumlah baris sebelum uji: ', @before, ', sampel id: ', @sampleId);

BEGIN TRY
    UPDATE dbo.AUDIT_LOGS SET action = N'TAMPERED' WHERE id = @sampleId;
    PRINT 'GAGAL: UPDATE berhasil dijalankan (seharusnya ditolak).';
END TRY
BEGIN CATCH
    PRINT CONCAT('OK: UPDATE ditolak. Error ', ERROR_NUMBER(), ': ', ERROR_MESSAGE());
END CATCH;

BEGIN TRY
    DELETE FROM dbo.AUDIT_LOGS WHERE id = @sampleId;
    PRINT 'GAGAL: DELETE berhasil dijalankan (seharusnya ditolak).';
END TRY
BEGIN CATCH
    PRINT CONCAT('OK: DELETE ditolak. Error ', ERROR_NUMBER(), ': ', ERROR_MESSAGE());
END CATCH;

DECLARE @after INT = (SELECT COUNT(*) FROM dbo.AUDIT_LOGS);
PRINT CONCAT('Jumlah baris sesudah uji: ', @after);

IF @before = @after
    PRINT 'OK: jumlah baris tidak berubah.';
ELSE
    PRINT 'GAGAL: jumlah baris berubah.';

SELECT id, action, target_table, target_id, created_at
FROM dbo.AUDIT_LOGS
WHERE id = @sampleId;
GO

-- Bukti LOGIN/LOGOUT beserta ip_address dan user_agent.
SELECT TOP (10)
    a.id,
    a.created_at,
    u.email,
    a.action,
    a.target_id,
    JSON_VALUE(a.metadata, '$.role')       AS role,
    JSON_VALUE(a.metadata, '$.ip_address') AS ip_address,
    JSON_VALUE(a.metadata, '$.user_agent') AS user_agent,
    JSON_VALUE(a.metadata, '$.result')     AS result
FROM dbo.AUDIT_LOGS a
INNER JOIN dbo.USERS u ON u.id = a.user_id
WHERE a.action IN (N'LOGIN', N'LOGOUT')
ORDER BY a.created_at DESC, a.id DESC;
GO
