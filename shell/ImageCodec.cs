using System;
using System.Drawing;
using System.Drawing.Imaging;
using System.IO;
using System.Runtime.InteropServices;

namespace PaxFerreaStudio
{
    public static class ImageCodec
    {
        public static Bitmap LoadAny(string path)
        {
            string ext = Path.GetExtension(path).ToLowerInvariant();
            if (ext == ".tga")
                return DecodeTga(File.ReadAllBytes(path));
            if (ext == ".dds")
                return DecodeDds(File.ReadAllBytes(path));
            using (FileStream fs = File.OpenRead(path))
            using (Image img = Image.FromStream(fs))
            {
                return new Bitmap(img);
            }
        }

        public static byte[] LoadAsPngBytes(string path, int frames, int frameIndex)
        {
            using (Bitmap full = LoadAny(path))
            {
                if (frames < 1) frames = 1;
                if (frameIndex < 1) frameIndex = 1;
                if (frameIndex > frames) frameIndex = frames;

                if (frames > 1 && full.Width >= frames)
                {
                    int fw = full.Width / frames;
                    int fx = (frameIndex - 1) * fw;
                    if (fw > 0 && fx + fw <= full.Width)
                    {
                        Rectangle crop = new Rectangle(fx, 0, fw, full.Height);
                        using (Bitmap sliced = full.Clone(crop, PixelFormat.Format32bppArgb))
                        using (MemoryStream ms = new MemoryStream())
                        {
                            sliced.Save(ms, ImageFormat.Png);
                            return ms.ToArray();
                        }
                    }
                }
                using (MemoryStream ms = new MemoryStream())
                {
                    full.Save(ms, ImageFormat.Png);
                    return ms.ToArray();
                }
            }
        }

        public static void SaveTga32(Bitmap bmp, string outPath)
        {
            int w = bmp.Width;
            int h = bmp.Height;
            byte[] header = new byte[18];
            header[2] = 2; // uncompressed true-color
            header[12] = (byte)(w & 0xFF);
            header[13] = (byte)((w >> 8) & 0xFF);
            header[14] = (byte)(h & 0xFF);
            header[15] = (byte)((h >> 8) & 0xFF);
            header[16] = 32; // 32 bpp
            header[17] = 0x28; // top-left origin, 8-bit alpha

            byte[] pixels = new byte[w * h * 4];
            BitmapData data = bmp.LockBits(new Rectangle(0, 0, w, h), ImageLockMode.ReadOnly, PixelFormat.Format32bppArgb);
            try
            {
                for (int y = 0; y < h; y++)
                {
                    Marshal.Copy(IntPtr.Add(data.Scan0, y * data.Stride), pixels, y * w * 4, w * 4);
                }
            }
            finally
            {
                bmp.UnlockBits(data);
            }

            string dir = Path.GetDirectoryName(outPath);
            if (!string.IsNullOrEmpty(dir) && !Directory.Exists(dir))
                Directory.CreateDirectory(dir);

            using (FileStream fs = File.Create(outPath))
            {
                fs.Write(header, 0, header.Length);
                fs.Write(pixels, 0, pixels.Length);
            }
        }

        public static Bitmap DecodeTga(byte[] data)
        {
            if (data == null || data.Length < 18) throw new InvalidDataException("Invalid TGA header");
            int idLength = data[0];
            int imageType = data[2];
            int width = data[12] | (data[13] << 8);
            int height = data[14] | (data[15] << 8);
            int bpp = data[16];
            bool topDown = (data[17] & 0x20) != 0;
            if (width <= 0 || height <= 0) throw new InvalidDataException("Invalid TGA dimensions");
            if (bpp != 24 && bpp != 32) throw new NotSupportedException("Unsupported TGA bpp: " + bpp);

            int bytesPerPixel = bpp / 8;
            int offset = 18 + idLength;
            byte[] dst = new byte[width * height * 4];
            int totalPixels = width * height;
            int px = 0;

            if (imageType == 2)
            {
                for (int i = 0; i < totalPixels && offset + bytesPerPixel <= data.Length; i++)
                {
                    int di = i * 4;
                    dst[di + 0] = data[offset + 0];
                    dst[di + 1] = data[offset + 1];
                    dst[di + 2] = data[offset + 2];
                    dst[di + 3] = bytesPerPixel == 4 ? data[offset + 3] : (byte)255;
                    offset += bytesPerPixel;
                }
            }
            else if (imageType == 10)
            {
                while (px < totalPixels && offset < data.Length)
                {
                    byte packet = data[offset++];
                    int count = (packet & 0x7F) + 1;
                    bool rle = (packet & 0x80) != 0;
                    if (rle)
                    {
                        if (offset + bytesPerPixel > data.Length) break;
                        byte b = data[offset + 0];
                        byte g = data[offset + 1];
                        byte r = data[offset + 2];
                        byte a = bytesPerPixel == 4 ? data[offset + 3] : (byte)255;
                        offset += bytesPerPixel;
                        for (int k = 0; k < count && px < totalPixels; k++, px++)
                        {
                            int di = px * 4;
                            dst[di + 0] = b;
                            dst[di + 1] = g;
                            dst[di + 2] = r;
                            dst[di + 3] = a;
                        }
                    }
                    else
                    {
                        for (int k = 0; k < count && px < totalPixels && offset + bytesPerPixel <= data.Length; k++, px++)
                        {
                            int di = px * 4;
                            dst[di + 0] = data[offset + 0];
                            dst[di + 1] = data[offset + 1];
                            dst[di + 2] = data[offset + 2];
                            dst[di + 3] = bytesPerPixel == 4 ? data[offset + 3] : (byte)255;
                            offset += bytesPerPixel;
                        }
                    }
                }
            }
            else
            {
                throw new NotSupportedException("Unsupported TGA image type: " + imageType);
            }

            if (!topDown)
            {
                byte[] flipped = new byte[dst.Length];
                int stride = width * 4;
                for (int y = 0; y < height; y++)
                {
                    Buffer.BlockCopy(dst, (height - 1 - y) * stride, flipped, y * stride, stride);
                }
                dst = flipped;
            }

            return BytesToBitmap(dst, width, height);
        }

        public static Bitmap DecodeDds(byte[] data)
        {
            if (data == null || data.Length < 128) throw new InvalidDataException("Invalid DDS header");
            if (data[0] != 'D' || data[1] != 'D' || data[2] != 'S' || data[3] != ' ')
                throw new InvalidDataException("Missing DDS magic");

            int height = BitConverter.ToInt32(data, 12);
            int width = BitConverter.ToInt32(data, 16);
            int pfFlags = BitConverter.ToInt32(data, 80);
            int fourCC = BitConverter.ToInt32(data, 84);
            int rgbBitCount = BitConverter.ToInt32(data, 88);
            int offset = 128;

            byte[] dst = new byte[width * height * 4];
            if ((pfFlags & 0x4) != 0) // DDPF_FOURCC
            {
                string cc = System.Text.Encoding.ASCII.GetString(data, 84, 4);
                if (cc == "DXT1") DecodeDxt1(data, offset, width, height, dst);
                else if (cc == "DXT3") DecodeDxt3(data, offset, width, height, dst);
                else if (cc == "DXT5") DecodeDxt5(data, offset, width, height, dst);
                else throw new NotSupportedException("Unsupported DDS FourCC: " + cc);
            }
            else if (rgbBitCount == 32)
            {
                uint rMask = BitConverter.ToUInt32(data, 92);
                bool swapRB = (rMask == 0x000000FF);
                int total = width * height * 4;
                for (int i = 0; i < total && offset + 3 < data.Length; i += 4)
                {
                    if (swapRB)
                    {
                        dst[i + 2] = data[offset + 0];
                        dst[i + 1] = data[offset + 1];
                        dst[i + 0] = data[offset + 2];
                        dst[i + 3] = data[offset + 3];
                    }
                    else
                    {
                        dst[i + 0] = data[offset + 0];
                        dst[i + 1] = data[offset + 1];
                        dst[i + 2] = data[offset + 2];
                        dst[i + 3] = data[offset + 3];
                    }
                    offset += 4;
                }
            }
            else
            {
                throw new NotSupportedException("Unsupported DDS format (bpp=" + rgbBitCount + ")");
            }

            return BytesToBitmap(dst, width, height);
        }

        private static Bitmap BytesToBitmap(byte[] bgra, int width, int height)
        {
            Bitmap bmp = new Bitmap(width, height, PixelFormat.Format32bppArgb);
            BitmapData bd = bmp.LockBits(new Rectangle(0, 0, width, height), ImageLockMode.WriteOnly, PixelFormat.Format32bppArgb);
            try
            {
                for (int y = 0; y < height; y++)
                {
                    Marshal.Copy(bgra, y * width * 4, IntPtr.Add(bd.Scan0, y * bd.Stride), width * 4);
                }
            }
            finally
            {
                bmp.UnlockBits(bd);
            }
            return bmp;
        }

        private static void UnpackRgb565(ushort c, out byte r, out byte g, out byte b)
        {
            r = (byte)(((c >> 11) & 0x1F) * 255 / 31);
            g = (byte)(((c >> 5) & 0x3F) * 255 / 63);
            b = (byte)((c & 0x1F) * 255 / 31);
        }

        private static void DecodeColorBlock(byte[] src, int off, int bx, int by, int w, int h, byte[] dst, bool dxt1Alpha)
        {
            ushort c0 = BitConverter.ToUInt16(src, off);
            ushort c1 = BitConverter.ToUInt16(src, off + 2);
            uint bits = BitConverter.ToUInt32(src, off + 4);
            byte[] cr = new byte[4];
            byte[] cg = new byte[4];
            byte[] cb = new byte[4];
            byte[] ca = new byte[4];
            UnpackRgb565(c0, out cr[0], out cg[0], out cb[0]); ca[0] = 255;
            UnpackRgb565(c1, out cr[1], out cg[1], out cb[1]); ca[1] = 255;
            if (c0 > c1 || !dxt1Alpha)
            {
                cr[2] = (byte)((2 * cr[0] + cr[1]) / 3);
                cg[2] = (byte)((2 * cg[0] + cg[1]) / 3);
                cb[2] = (byte)((2 * cb[0] + cb[1]) / 3);
                ca[2] = 255;
                cr[3] = (byte)((cr[0] + 2 * cr[1]) / 3);
                cg[3] = (byte)((cg[0] + 2 * cg[1]) / 3);
                cb[3] = (byte)((cb[0] + 2 * cb[1]) / 3);
                ca[3] = 255;
            }
            else
            {
                cr[2] = (byte)((cr[0] + cr[1]) / 2);
                cg[2] = (byte)((cg[0] + cg[1]) / 2);
                cb[2] = (byte)((cb[0] + cb[1]) / 2);
                ca[2] = 255;
                cr[3] = 0; cg[3] = 0; cb[3] = 0; ca[3] = 0;
            }
            for (int y = 0; y < 4; y++)
            {
                int py = by * 4 + y;
                if (py >= h) continue;
                for (int x = 0; x < 4; x++)
                {
                    int px = bx * 4 + x;
                    if (px >= w) continue;
                    int idx = (int)((bits >> (2 * (y * 4 + x))) & 3);
                    int di = (py * w + px) * 4;
                    dst[di + 0] = cb[idx];
                    dst[di + 1] = cg[idx];
                    dst[di + 2] = cr[idx];
                    if (dxt1Alpha) dst[di + 3] = ca[idx];
                }
            }
        }

        private static void DecodeDxt1(byte[] src, int off, int w, int h, byte[] dst)
        {
            int bw = (w + 3) / 4;
            int bh = (h + 3) / 4;
            for (int by = 0; by < bh; by++)
                for (int bx = 0; bx < bw; bx++, off += 8)
                    if (off + 8 <= src.Length)
                        DecodeColorBlock(src, off, bx, by, w, h, dst, true);
        }

        private static void DecodeDxt3(byte[] src, int off, int w, int h, byte[] dst)
        {
            int bw = (w + 3) / 4;
            int bh = (h + 3) / 4;
            for (int by = 0; by < bh; by++)
            {
                for (int bx = 0; bx < bw; bx++, off += 16)
                {
                    if (off + 16 > src.Length) return;
                    ulong alphaBits = BitConverter.ToUInt64(src, off);
                    DecodeColorBlock(src, off + 8, bx, by, w, h, dst, false);
                    for (int y = 0; y < 4; y++)
                    {
                        int py = by * 4 + y;
                        if (py >= h) continue;
                        for (int x = 0; x < 4; x++)
                        {
                            int px = bx * 4 + x;
                            if (px >= w) continue;
                            int shift = (y * 4 + x) * 4;
                            byte a = (byte)(((alphaBits >> shift) & 0xF) * 17);
                            dst[(py * w + px) * 4 + 3] = a;
                        }
                    }
                }
            }
        }

        private static void DecodeDxt5(byte[] src, int off, int w, int h, byte[] dst)
        {
            int bw = (w + 3) / 4;
            int bh = (h + 3) / 4;
            byte[] aTable = new byte[8];
            for (int by = 0; by < bh; by++)
            {
                for (int bx = 0; bx < bw; bx++, off += 16)
                {
                    if (off + 16 > src.Length) return;
                    aTable[0] = src[off + 0];
                    aTable[1] = src[off + 1];
                    if (aTable[0] > aTable[1])
                    {
                        for (int i = 1; i <= 6; i++)
                            aTable[i + 1] = (byte)(((7 - i) * aTable[0] + i * aTable[1]) / 7);
                    }
                    else
                    {
                        for (int i = 1; i <= 4; i++)
                            aTable[i + 1] = (byte)(((5 - i) * aTable[0] + i * aTable[1]) / 5);
                        aTable[6] = 0;
                        aTable[7] = 255;
                    }
                    ulong bits = 0;
                    for (int i = 0; i < 6; i++) bits |= ((ulong)src[off + 2 + i]) << (8 * i);
                    DecodeColorBlock(src, off + 8, bx, by, w, h, dst, false);
                    for (int y = 0; y < 4; y++)
                    {
                        int py = by * 4 + y;
                        if (py >= h) continue;
                        for (int x = 0; x < 4; x++)
                        {
                            int px = bx * 4 + x;
                            if (px >= w) continue;
                            int idx = (int)((bits >> ((y * 4 + x) * 3)) & 7);
                            dst[(py * w + px) * 4 + 3] = aTable[idx];
                        }
                    }
                }
            }
        }
    }
}
