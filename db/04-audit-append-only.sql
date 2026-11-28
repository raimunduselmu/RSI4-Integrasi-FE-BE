-- ============================================================
-- Tugas 5 - Proteksi append-only AUDIT_LOGS di level database
--
-- 1. Index tambahan untuk filter targetId dan userId.
-- 2. Trigger INSTEAD OF UPDATE, DELETE yang selalu menolak perubahan.
-- 3. Hak akses user aplikasi dibatasi hanya SELECT dan INSERT.
--
-- Script idempoten: aman dijalankan berulang dan tidak menghapus data.
-- Jalankan sebagai sysadmin / db_owner (bukan sebagai user aplikasi).
-- Ganti nama user aplikasi di bawah bila DB_USER di .env berbeda.
-- ============================================================

USE review_kantin;
GO

SET XACT_ABORT ON;
GO

-- ------------------------------------------------------------
-- 1. Index untuk filter targetId (bersama targetTable) dan userId
-- ------------------------------------------------------------
IF NOT EXISTS (
    SELECT 1 FROM sys.indexes
    WHERE name = N'IX_AUDIT_LOGS_target'
      AND object_id = OBJECT_ID(N'dbo.AUDIT_LOGS')
)
BEGIN
    CREATE INDEX IX_AUDIT_LOGS_target
        ON dbo.AUDIT_LOGS (target_id, target_table, created_at DESC);
END
GO

-- IX_AUDIT_LOGS_user_created (user_id, created_at DESC) sudah dibuat oleh
-- 01-audit-log-schema.sql dan dipakai untuk filter userId.

-- ------------------------------------------------------------
-- 2. Trigger append-only
-- ------------------------------------------------------------
CREATE OR ALTER TRIGGER dbo.TR_AUDIT_LOGS_AppendOnly
ON dbo.AUDIT_LOGS
INSTEAD OF UPDATE, DELETE
AS
BEGIN
    SET NOCOUNT ON;
    THROW 50010, 'AUDIT_LOGS bersifat append-only. UPDATE dan DELETE tidak diizinkan.', 1;
END;
GO

-- Pastikan trigger aktif (bisa saja pernah di-disable manual).
ENABLE TRIGGER dbo.TR_AUDIT_LOGS_AppendOnly ON dbo.AUDIT_LOGS;
GO

-- ------------------------------------------------------------
-- 3. Permission user aplikasi: hanya SELECT dan INSERT
-- ------------------------------------------------------------
DECLARE @appUser SYSNAME = N'praktikum_user';

IF DATABASE_PRINCIPAL_ID(@appUser) IS NOT NULL
BEGIN
    DECLARE @sql NVARCHAR(MAX) =
        N'GRANT SELECT, INSERT ON dbo.AUDIT_LOGS TO ' + QUOTENAME(@appUser) + N';' +
        N'DENY UPDATE, DELETE, ALTER, CONTROL, TAKE OWNERSHIP ON dbo.AUDIT_LOGS TO ' + QUOTENAME(@appUser) + N';';

    EXEC sys.sp_executesql @sql;
    PRINT 'Permission AUDIT_LOGS untuk ' + @appUser + ': SELECT, INSERT (UPDATE/DELETE di-DENY).';
END
ELSE
BEGIN
    PRINT 'User database ' + @appUser + ' tidak ditemukan. Trigger tetap melindungi AUDIT_LOGS.';
END
GO

-- ------------------------------------------------------------
-- Verifikasi
-- ------------------------------------------------------------
SELECT t.name AS trigger_name, t.is_disabled, t.is_instead_of_trigger
FROM sys.triggers t
WHERE t.parent_id = OBJECT_ID(N'dbo.AUDIT_LOGS');

SELECT pr.name AS principal_name, pe.permission_name, pe.state_desc
FROM sys.database_permissions pe
INNER JOIN sys.database_principals pr ON pr.principal_id = pe.grantee_principal_id
WHERE pe.major_id = OBJECT_ID(N'dbo.AUDIT_LOGS')
ORDER BY pr.name, pe.permission_name;
GO

PRINT 'AUDIT_LOGS sekarang append-only.';
GO
