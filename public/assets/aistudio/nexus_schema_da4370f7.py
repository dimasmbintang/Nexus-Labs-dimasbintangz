"""
Nexus Labs - skema database awal (SQLite).

Cara pakai di Google Colab:
    !python nexus_schema.py
Akan membuat file nexus.db dan mengisi contoh data.
"""

import sqlite3

DB_PATH = "nexus.db"

SCHEMA = """
CREATE TABLE IF NOT EXISTS matkul (
    id           INTEGER PRIMARY KEY AUTOINCREMENT,
    nama         TEXT NOT NULL UNIQUE,
    bidang       TEXT,            -- Fisika / Matematika / Komputasi
    topik_utama  TEXT,
    status       TEXT NOT NULL DEFAULT 'Belum mulai'
);

CREATE TABLE IF NOT EXISTS koleksi (
    id           INTEGER PRIMARY KEY AUTOINCREMENT,
    kategori     TEXT NOT NULL,   -- Fisika / Matematika / Referensi / Rumus / Latihan
    nama         TEXT NOT NULL UNIQUE,
    isi          TEXT,
    level        TEXT,            -- Sarjana / Lanjut
    sumber       TEXT,
    prioritas    TEXT DEFAULT 'Sedang',
    status       TEXT NOT NULL DEFAULT 'Belum mulai'
);

CREATE TABLE IF NOT EXISTS rumus (
    id           INTEGER PRIMARY KEY AUTOINCREMENT,
    koleksi_id   INTEGER REFERENCES koleksi(id),
    nama         TEXT NOT NULL,
    persamaan    TEXT NOT NULL,   -- ditulis dalam teks, misal: F = m * a
    variabel     TEXT,            -- contoh: F gaya (N), m massa (kg)
    syarat       TEXT,            -- kondisi saat rumus berlaku
    catatan      TEXT
);

CREATE TABLE IF NOT EXISTS referensi (
    id           INTEGER PRIMARY KEY AUTOINCREMENT,
    judul        TEXT NOT NULL,
    penulis      TEXT,
    tahun        INTEGER,
    doi          TEXT,
    jurnal       TEXT,
    ringkasan    TEXT,
    dibaca       INTEGER DEFAULT 0   -- 0 belum, 1 sudah
);

CREATE TABLE IF NOT EXISTS latihan (
    id           INTEGER PRIMARY KEY AUTOINCREMENT,
    koleksi_id   INTEGER REFERENCES koleksi(id),
    soal         TEXT NOT NULL,
    kesulitan    TEXT,            -- Mudah / Sedang / Sulit
    jawaban      TEXT,
    pembahasan   TEXT
);
"""

CONTOH_MATKUL = [
    ("Analisis Rangkaian Listrik", "Fisika", "Kirchhoff, Thevenin dan Norton, RLC"),
    ("Analisis Pengukuran Fisika", "Fisika", "Ketidakpastian, propagasi error, regresi"),
    ("Pemrograman Komputer", "Komputasi", "Algoritma, struktur data untuk fisika"),
    ("Kalkulus Multivariabel", "Matematika", "Turunan parsial, integral lipat, teorema vektor"),
    ("Pengantar Mekanika, Panas, dan Bunyi", "Fisika", "Mekanika dasar, termodinamika awal, gelombang"),
]

CONTOH_KOLEKSI = [
    ("Fisika", "Mekanika Klasik", "Hukum Newton, energi, momentum", "Sarjana", "Goldstein", "Tinggi"),
    ("Matematika", "Aljabar Linear", "Vektor eigen, diagonalisasi", "Sarjana", "Strang", "Tinggi"),
]

CONTOH_RUMUS = [
    # nama koleksi, nama rumus, persamaan, variabel, syarat
    ("Mekanika Klasik", "Hukum II Newton", "F = m * a",
     "F gaya (N), m massa (kg), a percepatan (m/s^2)",
     "Kecepatan jauh lebih kecil dari cahaya"),
]


def buat_database(path=DB_PATH):
    con = sqlite3.connect(path)
    con.execute("PRAGMA foreign_keys = ON")
    con.executescript(SCHEMA)

    con.executemany(
        "INSERT OR IGNORE INTO matkul (nama, bidang, topik_utama) VALUES (?, ?, ?)",
        CONTOH_MATKUL,
    )
    con.executemany(
        "INSERT OR IGNORE INTO koleksi (kategori, nama, isi, level, sumber, prioritas) "
        "VALUES (?, ?, ?, ?, ?, ?)",
        CONTOH_KOLEKSI,
    )
    for nama_koleksi, nama, persamaan, variabel, syarat in CONTOH_RUMUS:
        row = con.execute("SELECT id FROM koleksi WHERE nama = ?", (nama_koleksi,)).fetchone()
        if row:
            con.execute(
                "INSERT INTO rumus (koleksi_id, nama, persamaan, variabel, syarat) "
                "VALUES (?, ?, ?, ?, ?)",
                (row[0], nama, persamaan, variabel, syarat),
            )
    con.commit()
    return con


if __name__ == "__main__":
    con = buat_database()
    for tabel in ["matkul", "koleksi", "rumus", "referensi", "latihan"]:
        n = con.execute(f"SELECT COUNT(*) FROM {tabel}").fetchone()[0]
        print(f"{tabel}: {n} baris")
    con.close()
