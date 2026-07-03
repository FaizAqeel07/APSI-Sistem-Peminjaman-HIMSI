-- ============================================================
-- 0. CLEANUP (DROP IF EXISTS for repeatable executions)
-- ============================================================
DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users CASCADE;
DROP FUNCTION IF EXISTS public.handle_new_user() CASCADE;
DROP TRIGGER IF EXISTS set_request_code ON public.loan_requests CASCADE;
DROP FUNCTION IF EXISTS public.generate_request_code() CASCADE;
DROP FUNCTION IF EXISTS public.is_admin() CASCADE;
DROP FUNCTION IF EXISTS public.confirm_return(UUID) CASCADE;

DROP TABLE IF EXISTS public.reports CASCADE;
DROP TABLE IF EXISTS public.notifications CASCADE;
DROP TABLE IF EXISTS public.payments CASCADE;
DROP TABLE IF EXISTS public.loan_requests CASCADE;
DROP TABLE IF EXISTS public.assets CASCADE;
DROP TABLE IF EXISTS public.profiles CASCADE;

-- ============================================================
-- 1. PROFILES / tb_pengguna
-- ============================================================
CREATE TABLE public.profiles (
  id            UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  full_name     TEXT NOT NULL,
  email         TEXT NOT NULL UNIQUE,
  role          TEXT DEFAULT 'anggota' CHECK (role IN ('anggota', 'admin')),
  nim_nip       TEXT,
  no_hp         TEXT,
  status_akun   TEXT DEFAULT 'aktif' CHECK (status_akun IN ('aktif', 'nonaktif')),
  avatar_url    TEXT,
  created_at    TIMESTAMPTZ DEFAULT NOW(),
  updated_at    TIMESTAMPTZ DEFAULT NOW()
);


-- ============================================================
-- 2. ASSETS / tb_aset
-- ============================================================
CREATE TABLE public.assets (
  id               UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  nama_aset        TEXT NOT NULL,
  kategori         TEXT NOT NULL CHECK (kategori IN ('Elektronik', 'Fasilitas', 'Digital', 'Akun', 'Perlengkapan')),
  jumlah_total     INTEGER NOT NULL DEFAULT 1 CHECK (jumlah_total >= 1),
  jumlah_tersedia  INTEGER NOT NULL DEFAULT 1,
  status           TEXT DEFAULT 'tersedia' CHECK (status IN ('tersedia', 'dipinjam', 'dalam_perbaikan')),
  biaya_harian     DECIMAL(10,2) NOT NULL DEFAULT 0 CHECK (biaya_harian >= 0),
  deskripsi        TEXT,
  foto             TEXT,
  created_at       TIMESTAMPTZ DEFAULT NOW(),
  updated_at       TIMESTAMPTZ DEFAULT NOW(),
  CONSTRAINT unit_check CHECK (jumlah_tersedia >= 0 AND jumlah_tersedia <= jumlah_total)
);

-- ============================================================
-- 3. LOAN REQUESTS / tb_peminjaman
-- ============================================================
CREATE TABLE public.loan_requests (
  id                    UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  request_code          TEXT UNIQUE NOT NULL,
  id_anggota            UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  id_aset               UUID NOT NULL REFERENCES public.assets(id) ON DELETE CASCADE,
  tgl_permohonan        TIMESTAMPTZ DEFAULT NOW(),
  tgl_pinjam            DATE NOT NULL,
  tgl_kembali_rencana   DATE NOT NULL,
  tgl_kembali_aktual    DATE,
  keperluan             TEXT NOT NULL,
  status                TEXT DEFAULT 'menunggu' CHECK (status IN (
                          'menunggu',
                          'disetujui',
                          'ditolak',
                          'menunggu_pembayaran',
                          'lunas',
                          'siap_serah',
                          'aktif',
                          'selesai',
                          'terlambat'
                        )),
  catatan_admin         TEXT,
  created_at            TIMESTAMPTZ DEFAULT NOW()
);

-- ============================================================
-- 4. PAYMENTS / tb_pembayaran
-- ============================================================
CREATE TABLE public.payments (
  id                    UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  id_peminjaman         UUID NOT NULL UNIQUE REFERENCES public.loan_requests(id) ON DELETE CASCADE,
  nominal               DECIMAL(10,2) NOT NULL,
  metode_bayar          TEXT CHECK (metode_bayar IN ('transfer_bank', 'tunai')),
  bukti_bayar           TEXT,
  status                TEXT DEFAULT 'menunggu' CHECK (status IN ('menunggu', 'terkonfirmasi', 'ditolak')),
  tgl_upload            TIMESTAMPTZ,
  tgl_konfirmasi        TIMESTAMPTZ,
  id_admin_konfirmasi   UUID REFERENCES public.profiles(id),
  catatan_tambahan      TEXT
);

-- ============================================================
-- 5. NOTIFICATIONS / tb_notifikasi
-- ============================================================
CREATE TABLE public.notifications (
  id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  id_peminjaman   UUID REFERENCES public.loan_requests(id) ON DELETE CASCADE,
  id_penerima     UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  jenis           TEXT NOT NULL CHECK (jenis IN (
                    'permohonan_masuk',
                    'validasi_disetujui',
                    'validasi_ditolak',
                    'konfirmasi_pembayaran',
                    'pengingat_pengembalian',
                    'pengembalian_selesai'
                  )),
  pesan           TEXT NOT NULL,
  status_kirim    TEXT DEFAULT 'pending' CHECK (status_kirim IN ('terkirim', 'gagal', 'pending')),
  tgl_kirim       TIMESTAMPTZ DEFAULT NOW(),
  retry_count     INTEGER DEFAULT 0 CHECK (retry_count <= 3),
  is_read         BOOLEAN DEFAULT FALSE
);

-- ============================================================
-- 6. REPORTS / tb_laporan
-- ============================================================
CREATE TABLE public.reports (
  id                  UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  id_admin            UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  periode_awal        DATE NOT NULL,
  periode_akhir       DATE NOT NULL,
  filter_kategori     TEXT,
  total_transaksi     INTEGER,
  total_aset_dipinjam INTEGER,
  generated_at        TIMESTAMPTZ DEFAULT NOW(),
  file_pdf            TEXT
);

-- ============================================================
-- AUTOMATIONS & TRIGGERS
-- ============================================================

-- 1. Profile Creation on Sign Up
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS TRIGGER AS $$
BEGIN
  INSERT INTO public.profiles (id, full_name, email, role, nim_nip, no_hp)
  VALUES (
    NEW.id,
    COALESCE(NEW.raw_user_meta_data->>'full_name', ''),
    NEW.email,
    COALESCE(NEW.raw_user_meta_data->>'role', 'anggota'),
    NEW.raw_user_meta_data->>'nim_nip',
    NEW.raw_user_meta_data->>'no_hp'
  );
  RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

CREATE OR REPLACE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW EXECUTE FUNCTION public.handle_new_user();

-- 2. Loan Request Code: PMJ-YYYY-NNN
CREATE OR REPLACE FUNCTION public.generate_request_code()
RETURNS TRIGGER AS $$
DECLARE
  year_str  TEXT := to_char(NOW(), 'YYYY');
  count_val INTEGER;
BEGIN
  SELECT COUNT(*) + 1 INTO count_val
  FROM public.loan_requests
  WHERE request_code LIKE 'PMJ-' || year_str || '-%';
  NEW.request_code := 'PMJ-' || year_str || '-' || LPAD(count_val::TEXT, 3, '0');
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE OR REPLACE TRIGGER set_request_code
  BEFORE INSERT ON public.loan_requests
  FOR EACH ROW EXECUTE FUNCTION public.generate_request_code();

-- ============================================================
-- ROW LEVEL SECURITY (RLS)
-- ============================================================

-- Helper function to check if the current user is an admin without RLS recursion
CREATE OR REPLACE FUNCTION public.is_admin()
RETURNS BOOLEAN AS $$
BEGIN
  RETURN COALESCE(
    (SELECT role = 'admin' FROM public.profiles WHERE id = auth.uid()),
    FALSE
  );
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Function to handle returns securely bypassing client RLS updates
CREATE OR REPLACE FUNCTION public.confirm_return(p_loan_id UUID)
RETURNS VOID AS $$
DECLARE
  v_asset_id UUID;
  v_borrower_id UUID;
  v_status TEXT;
BEGIN
  -- Get loan details
  SELECT id_aset, id_anggota, status INTO v_asset_id, v_borrower_id, v_status
  FROM public.loan_requests
  WHERE id = p_loan_id;

  -- Verify authorization: user must be the borrower or an admin
  IF v_borrower_id = auth.uid() OR public.is_admin() THEN
    -- Check if current status is active
    IF v_status != 'aktif' THEN
      RAISE EXCEPTION 'Peminjaman tidak dalam status aktif';
    END IF;

    -- 1. Update loan request status to selesai and tgl_kembali_aktual
    UPDATE public.loan_requests
    SET status = 'selesai',
        tgl_kembali_aktual = CURRENT_DATE
    WHERE id = p_loan_id;

    -- 2. Increment asset ketersediaan
    UPDATE public.assets
    SET jumlah_tersedia = LEAST(jumlah_total, jumlah_tersedia + 1),
        status = CASE WHEN LEAST(jumlah_total, jumlah_tersedia + 1) > 0 THEN 'tersedia' ELSE 'dipinjam' END
    WHERE id = v_asset_id;

  ELSE
    RAISE EXCEPTION 'Akses ditolak';
  END IF;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Function for admins to delete a user account securely
CREATE OR REPLACE FUNCTION public.delete_user(p_user_id UUID)
RETURNS VOID AS $$
BEGIN
  -- Verify caller is an admin
  IF public.is_admin() THEN
    -- Prevent self-deletion
    IF p_user_id = auth.uid() THEN
      RAISE EXCEPTION 'Tidak dapat menghapus akun Anda sendiri';
    END IF;

    -- Delete from auth.users (which cascades to public.profiles)
    DELETE FROM auth.users WHERE id = p_user_id;
  ELSE
    RAISE EXCEPTION 'Akses ditolak';
  END IF;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;


ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.assets ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.loan_requests ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.payments ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.notifications ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.reports ENABLE ROW LEVEL SECURITY;

-- Profiles Policies
CREATE POLICY "Allow select for self or admin or admin profiles" ON public.profiles
  FOR SELECT USING (auth.uid() = id OR public.is_admin() OR role = 'admin');

CREATE POLICY "Allow insert for self" ON public.profiles
  FOR INSERT WITH CHECK (auth.uid() = id);

CREATE POLICY "Allow insert for admin" ON public.profiles
  FOR INSERT WITH CHECK (public.is_admin());

CREATE POLICY "Allow update for self" ON public.profiles
  FOR UPDATE USING (auth.uid() = id);

CREATE POLICY "Allow update for admin" ON public.profiles
  FOR UPDATE USING (public.is_admin());

-- Assets Policies
CREATE POLICY "Allow public select for authenticated users" ON public.assets
  FOR SELECT TO authenticated USING (true);

CREATE POLICY "Allow admin all access to assets" ON public.assets
  FOR ALL USING (public.is_admin());

-- Loan Requests Policies
CREATE POLICY "Allow select own or admin" ON public.loan_requests
  FOR SELECT USING (id_anggota = auth.uid() OR public.is_admin());

CREATE POLICY "Allow insert for self" ON public.loan_requests
  FOR INSERT WITH CHECK (id_anggota = auth.uid());

CREATE POLICY "Allow update for admin" ON public.loan_requests
  FOR UPDATE USING (public.is_admin());

-- Payments Policies
CREATE POLICY "Allow select own payment or admin" ON public.payments
  FOR SELECT USING (
    EXISTS (SELECT 1 FROM public.loan_requests WHERE id = id_peminjaman AND id_anggota = auth.uid())
    OR public.is_admin()
  );

CREATE POLICY "Allow insert own payment or admin" ON public.payments
  FOR INSERT WITH CHECK (
    EXISTS (SELECT 1 FROM public.loan_requests WHERE id = id_peminjaman AND id_anggota = auth.uid())
    OR public.is_admin()
  );

CREATE POLICY "Allow update payment for admin" ON public.payments
  FOR UPDATE USING (public.is_admin());

CREATE POLICY "Allow update payment for owner" ON public.payments
  FOR UPDATE
  USING (
    EXISTS (
      SELECT 1 FROM public.loan_requests 
      WHERE id = id_peminjaman AND id_anggota = auth.uid()
    )
    AND status IN ('menunggu', 'ditolak')
  )
  WITH CHECK (
    status = 'menunggu'
  );

-- Notifications Policies
CREATE POLICY "Allow select own notifications" ON public.notifications
  FOR SELECT USING (id_penerima = auth.uid());

CREATE POLICY "Allow insert notifications for anyone" ON public.notifications
  FOR INSERT WITH CHECK (true);

CREATE POLICY "Allow update own notifications" ON public.notifications
  FOR UPDATE USING (id_penerima = auth.uid());

-- Reports Policies
CREATE POLICY "Allow all reports access for admin only" ON public.reports
  FOR ALL USING (public.is_admin());

-- 1. Berikan wewenang bagi Admin untuk mengubah (update) data profil anggota lain
DROP POLICY IF EXISTS "Allow update for admin" ON public.profiles;
CREATE POLICY "Allow update for admin" ON public.profiles 
  FOR UPDATE USING (public.is_admin());

-- 2. Buat fungsi RPC hapus user untuk admin
CREATE OR REPLACE FUNCTION public.delete_user(p_user_id UUID)
RETURNS VOID AS $$
BEGIN
  IF public.is_admin() THEN
    -- Mencegah admin menghapus dirinya sendiri
    IF p_user_id = auth.uid() THEN
      RAISE EXCEPTION 'Tidak dapat menghapus akun Anda sendiri';
    END IF;
    -- Hapus dari auth.users (cascade ke profiles)
    DELETE FROM auth.users WHERE id = p_user_id;
  ELSE
    RAISE EXCEPTION 'Akses ditolak';
  END IF;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- 3. Buat fungsi RPC reset password untuk admin
CREATE OR REPLACE FUNCTION public.reset_user_password(p_user_id UUID, p_new_password TEXT)
RETURNS VOID AS $$
BEGIN
  IF public.is_admin() THEN
    -- Update password langsung dengan hash Blowfish (crypt) di database
    UPDATE auth.users
    SET encrypted_password = crypt(p_new_password, gen_salt('bf'))
    WHERE id = p_user_id;
  ELSE
    RAISE EXCEPTION 'Akses ditolak';
  END IF;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Temporary debug function to inspect password hash in auth.users
CREATE OR REPLACE FUNCTION public.get_user_hash(p_user_id UUID)
RETURNS TEXT AS $$
DECLARE
  v_hash TEXT;
BEGIN
  SELECT encrypted_password INTO v_hash FROM auth.users WHERE id = p_user_id;
  RETURN v_hash;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- ============================================================
-- INITIAL SEED DATA
-- ============================================================

-- Seed Assets
INSERT INTO public.assets (nama_aset, kategori, jumlah_total, jumlah_tersedia, status, biaya_harian, deskripsi, foto) VALUES
('Laptop Acer Aspire 5', 'Elektronik', 1, 1, 'tersedia', 0, 'Laptop Acer Aspire 5 Intel Core i5 RAM 8GB SSD 512GB.', NULL),
('Proyektor Epson EB-X500', 'Elektronik', 2, 2, 'tersedia', 50000, 'Proyektor Epson 3600 Lumens HDMI VGA.', NULL),
('Kamera DSLR Canon EOS 90D', 'Elektronik', 1, 0, 'dipinjam', 100000, 'Kamera DSLR Canon 90D body only.', NULL),
('Ruang Rapat Utama B', 'Fasilitas', 1, 1, 'tersedia', 0, 'Ruang rapat kapasitas 20 orang lengkap AC dan SmartTV.', NULL),
('Speaker Portable JBL', 'Elektronik', 2, 2, 'tersedia', 25000, 'Speaker Bluetooth Portable JBL PartyBox.', NULL),
('Laptop ASUS ROG Strix', 'Elektronik', 1, 1, 'tersedia', 0, 'Laptop Gaming ASUS ROG Strix RAM 16GB.', NULL),
('Kamera Sony A7III', 'Elektronik', 1, 1, 'tersedia', 150000, 'Kamera Mirrorless Sony Alpha 7 III Body.', NULL);
