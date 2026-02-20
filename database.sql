-- Agregar columna is_active a novelty_types si no existe
ALTER TABLE novelty_types ADD COLUMN IF NOT EXISTS is_active TINYINT(1) DEFAULT 1;

-- El resto del archivo se mantiene igual...
-- Agregar columna settings a companies si no existe
ALTER TABLE companies ADD COLUMN IF NOT EXISTS settings JSON NULL;

-- Soporte para Eliminación Lógica (Soft Delete)
ALTER TABLE companies ADD COLUMN IF NOT EXISTS onDelete TINYINT(1) DEFAULT 0;
ALTER TABLE users ADD COLUMN IF NOT EXISTS onDelete TINYINT(1) DEFAULT 0;
ALTER TABLE roles ADD COLUMN IF NOT EXISTS onDelete TINYINT(1) DEFAULT 0;
ALTER TABLE collaborators ADD COLUMN IF NOT EXISTS onDelete TINYINT(1) DEFAULT 0;
ALTER TABLE contracts ADD COLUMN IF NOT EXISTS onDelete TINYINT(1) DEFAULT 0;
ALTER TABLE positions ADD COLUMN IF NOT EXISTS onDelete TINYINT(1) DEFAULT 0;
ALTER TABLE cost_centers ADD COLUMN IF NOT EXISTS onDelete TINYINT(1) DEFAULT 0;
ALTER TABLE marking_zones ADD COLUMN IF NOT EXISTS onDelete TINYINT(1) DEFAULT 0;
ALTER TABLE shifts ADD COLUMN IF NOT EXISTS onDelete TINYINT(1) DEFAULT 0;
ALTER TABLE novelty_types ADD COLUMN IF NOT EXISTS onDelete TINYINT(1) DEFAULT 0;
ALTER TABLE novelties ADD COLUMN IF NOT EXISTS onDelete TINYINT(1) DEFAULT 0;
ALTER TABLE schedules ADD COLUMN IF NOT EXISTS onDelete TINYINT(1) DEFAULT 0;

-- Tabla de Biometría Facial
CREATE TABLE IF NOT EXISTS collaborator_biometrics (
    id CHAR(36) PRIMARY KEY,
    company_id CHAR(36) NOT NULL,
    collaborator_id CHAR(36) NOT NULL,
    biometric_template JSON NOT NULL,
    provider VARCHAR(50) DEFAULT 'local-euclidean',
    version VARCHAR(20) DEFAULT 'v1',
    createdAt TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updatedAt TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    UNIQUE KEY idx_unique_collab_bio (company_id, collaborator_id),
    FOREIGN KEY (company_id) REFERENCES companies(id) ON DELETE CASCADE,
    FOREIGN KEY (collaborator_id) REFERENCES collaborators(id) ON DELETE CASCADE
);

-- Tabla de Huellas Dactilares
CREATE TABLE IF NOT EXISTS collaborator_fingerprints (
    id CHAR(36) PRIMARY KEY,
    company_id CHAR(36) NOT NULL,
    collaborator_id CHAR(36) NOT NULL,
    finger_name VARCHAR(50) NOT NULL,
    biometric_template JSON NOT NULL,
    device_info JSON NULL,
    createdAt TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    UNIQUE KEY idx_unique_finger (collaborator_id, finger_name),
    FOREIGN KEY (company_id) REFERENCES companies(id) ON DELETE CASCADE,
    FOREIGN KEY (collaborator_id) REFERENCES collaborators(id) ON DELETE CASCADE
);

-- Modificación de registros de asistencia
ALTER TABLE attendance_records ADD COLUMN IF NOT EXISTS biometric_validation_id CHAR(36) NULL;
ALTER TABLE attendance_records ADD COLUMN IF NOT EXISTS biometric_score DECIMAL(5,4) NULL;

-- Gestión de Turnos
ALTER TABLE shifts ADD COLUMN IF NOT EXISTS is_active BOOLEAN DEFAULT TRUE;
ALTER TABLE shifts ADD COLUMN IF NOT EXISTS is_automatic_marking BOOLEAN DEFAULT FALSE;
ALTER TABLE shifts ADD COLUMN IF NOT EXISTS marking_zones_json JSON NULL;

-- Gestión de Zonas
ALTER TABLE marking_zones ADD COLUMN IF NOT EXISTS is_active BOOLEAN DEFAULT TRUE;