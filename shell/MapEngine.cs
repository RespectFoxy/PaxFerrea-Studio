using System;
using System.Collections;
using System.Collections.Generic;
using System.Drawing;
using System.Drawing.Imaging;
using System.Globalization;
using System.IO;
using System.Runtime.InteropServices;
using System.Text;
using System.Text.RegularExpressions;
using Match = System.Text.RegularExpressions.Match;

namespace PaxFerreaStudio
{
    public class MapProvInfo
    {
        public int Id;
        public int R, G, B;
        public string Type = "land";
        public bool Coastal;
        public string Terrain = "plains";
        public int Continent;
        public int StateId;
        public int RegionId;
        public long SumX, SumY;
        public int Count;
        public int Cx { get { return Count > 0 ? (int)(SumX / Count) : -1; } }
        public int Cy { get { return Count > 0 ? (int)(SumY / Count) : -1; } }
    }

    public class MapStateInfo
    {
        public int Id;
        public string Name = "";
        public string LocName = "";
        public string RelPath = "";
        public int Manpower;
        public string StateCategory = "rural";
        public string Owner = "";
        public string Controller = "";
        public double LocalSupplies;
        public List<string> Cores = new List<string>();
        public List<string> Claims = new List<string>();
        public List<int> Provinces = new List<int>();
        public Dictionary<int, int> VictoryPoints = new Dictionary<int, int>();
        public Dictionary<string, int> Buildings = new Dictionary<string, int>(StringComparer.OrdinalIgnoreCase);
        public Dictionary<string, int> Resources = new Dictionary<string, int>(StringComparer.OrdinalIgnoreCase);
        public int Cx, Cy;
    }

    public class MapRegionInfo
    {
        public int Id;
        public string Name = "";
        public string LocName = "";
        public string RelPath = "";
        public string NavalTerrain = "";
        public int R = 100, G = 120, B = 150;
        public List<int> Provinces = new List<int>();
    }

    public class MapEngine
    {
        private readonly object _lock = new object();
        private bool _loaded;
        private string _loadedMod = "";
        private string _loadedVanilla = "";
        private int _revision = 1;

        public int GridW;
        public int GridH;
        private int _downsample = 4;
        private ushort[] _provGrid;
        private byte[] _borderMask;

        private Dictionary<int, MapProvInfo> _provinces = new Dictionary<int, MapProvInfo>();
        private Dictionary<int, int> _rgbToProv = new Dictionary<int, int>();
        private Dictionary<int, MapStateInfo> _states = new Dictionary<int, MapStateInfo>();
        private Dictionary<int, MapRegionInfo> _regions = new Dictionary<int, MapRegionInfo>();
        private Dictionary<string, int[]> _tagColors = new Dictionary<string, int[]>(StringComparer.OrdinalIgnoreCase);
        private Dictionary<string, string> _tagIdeologies = new Dictionary<string, string>(StringComparer.OrdinalIgnoreCase);
        private List<int[]> _railways = new List<int[]>();
        private List<int> _supplyNodes = new List<int>();
        private Stack<List<int[]>> _drawUndoStack = new Stack<List<int[]>>();
        private HashSet<int> _dirtyStates = new HashSet<int>();
        private HashSet<int> _dirtyRegions = new HashSet<int>();
        private bool _dirtyDefinitions;
        private bool _dirtyProvincesBmp;
        private Dictionary<string, string> _dirtyLoc = new Dictionary<string, string>(StringComparer.OrdinalIgnoreCase);

        private int PendingDraftCount()
        {
            return _dirtyStates.Count + _dirtyRegions.Count + _dirtyLoc.Count + (_dirtyDefinitions ? 1 : 0) + (_dirtyProvincesBmp ? 1 : 0);
        }
        private Dictionary<string, string> _locRef = new Dictionary<string, string>(StringComparer.OrdinalIgnoreCase);

        private static readonly string[] BUILDING_KEYS = new string[] {
            "infrastructure", "industrial_complex", "arms_factory", "dockyard",
            "air_base", "anti_air_building", "radar_station", "fuel_silo",
            "rocket_site", "nuclear_reactor"
        };

        private static readonly string[] RESOURCE_KEYS = new string[] {
            "oil", "aluminium", "rubber", "tungsten", "steel", "chromium"
        };

        private static readonly string[] TERRAIN_LIST = new string[] {
            "plains", "forest", "hills", "mountain", "urban",
            "desert", "jungle", "marsh", "lakes", "ocean", "unknown"
        };

        private static readonly string[] STATE_CATEGORIES = new string[] {
            "wasteland", "enclave", "tiny_island", "small_island", "pastoral",
            "rural", "town", "large_town", "city", "large_city", "metropolis", "megalopolis"
        };

        public void Invalidate()
        {
            lock (_lock)
            {
                _loaded = false;
                _loadedMod = "";
                _loadedVanilla = "";
                _provGrid = null;
                _borderMask = null;
                _provinces.Clear();
                _rgbToProv.Clear();
                _states.Clear();
                _regions.Clear();
                _tagColors.Clear();
                _tagIdeologies.Clear();
                _railways.Clear();
                _supplyNodes.Clear();
                _drawUndoStack.Clear();
                _dirtyStates.Clear();
                _dirtyRegions.Clear();
                _dirtyDefinitions = false;
                _dirtyProvincesBmp = false;
            }
        }

        private static string ResolveMapFile(string modPath, string vanillaPath, string rel)
        {
            if (!string.IsNullOrEmpty(modPath))
            {
                string p = Path.Combine(modPath, rel.Replace('/', Path.DirectorySeparatorChar));
                if (File.Exists(p)) return p;
            }
            if (!string.IsNullOrEmpty(vanillaPath))
            {
                string p = Path.Combine(vanillaPath, rel.Replace('/', Path.DirectorySeparatorChar));
                if (File.Exists(p)) return p;
            }
            return "";
        }

        private static bool HasReplacePath(string modPath, string targetRel)
        {
            if (string.IsNullOrEmpty(modPath)) return false;
            string desc = Path.Combine(modPath, "descriptor.mod");
            if (!File.Exists(desc)) return false;
            try
            {
                string txt = File.ReadAllText(desc, Encoding.UTF8);
                return txt.IndexOf("replace_path=\"" + targetRel + "\"", StringComparison.OrdinalIgnoreCase) >= 0 ||
                       txt.IndexOf("replace_path = \"" + targetRel + "\"", StringComparison.OrdinalIgnoreCase) >= 0;
            }
            catch { return false; }
        }

        public void EnsureLoaded(string modPath, string vanillaPath, Dictionary<string, string> loc)
        {
            lock (_lock)
            {
                _locRef = loc ?? new Dictionary<string, string>(StringComparer.OrdinalIgnoreCase);
                string m = modPath ?? "";
                string v = vanillaPath ?? "";
                if (_loaded && string.Equals(_loadedMod, m, StringComparison.OrdinalIgnoreCase) &&
                    string.Equals(_loadedVanilla, v, StringComparison.OrdinalIgnoreCase))
                    return;

                Invalidate();
                _loadedMod = m;
                _loadedVanilla = v;

                string defPath = ResolveMapFile(m, v, "map/definition.csv");
                string bmpPath = ResolveMapFile(m, v, "map/provinces.bmp");
                if (string.IsNullOrEmpty(defPath) || string.IsNullOrEmpty(bmpPath))
                {
                    _loaded = false;
                    return;
                }

                LoadDefinitions(defPath);
                LoadProvincesBmp(bmpPath);
                LoadCountryColorsAndIdeologies(m, v);
                LoadStates(m, v);
                LoadRegions(m, v);
                LoadLogistics(m, v);
                RecomputeStateCentroids();
                RecomputeBorders();
                _revision++;
                _loaded = true;
            }
        }

        private void LoadDefinitions(string defPath)
        {
            string[] lines = File.ReadAllLines(defPath, Encoding.UTF8);
            for (int i = 0; i < lines.Length; i++)
            {
                string line = lines[i].Trim();
                if (line.Length == 0) continue;
                string[] parts = line.Split(';');
                if (parts.Length < 8) continue;
                int id, r, g, b, cont;
                if (!int.TryParse(parts[0], out id) || id <= 0 || id > 65535) continue;
                if (!int.TryParse(parts[1], out r) || !int.TryParse(parts[2], out g) || !int.TryParse(parts[3], out b)) continue;
                int.TryParse(parts[7], out cont);

                MapProvInfo p = new MapProvInfo();
                p.Id = id;
                p.R = r;
                p.G = g;
                p.B = b;
                p.Type = parts[4].Trim();
                p.Coastal = string.Equals(parts[5].Trim(), "true", StringComparison.OrdinalIgnoreCase);
                p.Terrain = parts[6].Trim();
                p.Continent = cont;
                _provinces[id] = p;
                int key = ((r & 255) << 16) | ((g & 255) << 8) | (b & 255);
                if (!_rgbToProv.ContainsKey(key)) _rgbToProv[key] = id;
            }
        }

        private void LoadProvincesBmp(string bmpPath)
        {
            using (Bitmap bmp = new Bitmap(bmpPath))
            {
                int srcW = bmp.Width;
                int srcH = bmp.Height;
                _downsample = 1;
                GridW = Math.Max(1, srcW / _downsample);
                GridH = Math.Max(1, srcH / _downsample);
                _provGrid = new ushort[GridW * GridH];

                Rectangle rect = new Rectangle(0, 0, srcW, srcH);
                BitmapData bd = bmp.LockBits(rect, ImageLockMode.ReadOnly, PixelFormat.Format24bppRgb);
                try
                {
                    int stride = bd.Stride;
                    byte[] raw = new byte[Math.Abs(stride) * srcH];
                    Marshal.Copy(bd.Scan0, raw, 0, raw.Length);
                    for (int gy = 0; gy < GridH; gy++)
                    {
                        int sy = gy * _downsample;
                        int rowOff = sy * stride;
                        int gRow = gy * GridW;
                        for (int gx = 0; gx < GridW; gx++)
                        {
                            int sx = gx * _downsample;
                            int idx = rowOff + sx * 3;
                            int b = raw[idx];
                            int g = raw[idx + 1];
                            int r = raw[idx + 2];
                            int key = (r << 16) | (g << 8) | b;
                            int pid;
                            if (_rgbToProv.TryGetValue(key, out pid))
                            {
                                _provGrid[gRow + gx] = (ushort)pid;
                                MapProvInfo pi;
                                if (_provinces.TryGetValue(pid, out pi))
                                {
                                    pi.SumX += gx;
                                    pi.SumY += gy;
                                    pi.Count++;
                                }
                            }
                        }
                    }
                }
                finally
                {
                    bmp.UnlockBits(bd);
                }
            }
        }

        private void LoadCountryColorsAndIdeologies(string modPath, string vanillaPath)
        {
            string[] roots = new string[] { vanillaPath, modPath };
            for (int r = 0; r < roots.Length; r++)
            {
                if (string.IsNullOrEmpty(roots[r])) continue;
                string colFile = Path.Combine(roots[r], "common", "countries", "colors.txt");
                if (File.Exists(colFile))
                {
                    try
                    {
                        PdxNode root = PdxParser.Parse(File.ReadAllText(colFile, Encoding.UTF8));
                        if (root.Children != null)
                        {
                            for (int i = 0; i < root.Children.Count; i++)
                            {
                                PdxNode ch = root.Children[i];
                                if (!ch.IsBlock || string.IsNullOrEmpty(ch.Key) || ch.Key.Length > 4) continue;
                                int[] rgb = ParseColorNode(ch.GetChild("color"));
                                if (rgb != null) _tagColors[ch.Key.ToUpperInvariant()] = rgb;
                            }
                        }
                    }
                    catch { }
                }

                string hcDir = Path.Combine(roots[r], "history", "countries");
                if (Directory.Exists(hcDir))
                {
                    string[] files;
                    try { files = Directory.GetFiles(hcDir, "*.txt"); } catch { continue; }
                    for (int i = 0; i < files.Length; i++)
                    {
                        string fn = Path.GetFileNameWithoutExtension(files[i]);
                        if (fn.Length < 3) continue;
                        string tag = fn.Substring(0, 3).ToUpperInvariant();
                        try
                        {
                            string txt = File.ReadAllText(files[i], Encoding.UTF8);
                            Match m = Regex.Match(txt, @"ruling_party\s*=\s*([A-Za-z0-9_]+)");
                            if (m.Success) _tagIdeologies[tag] = m.Groups[1].Value.ToLowerInvariant();
                        }
                        catch { }
                    }
                }
            }
        }

        private static int[] ParseColorNode(PdxNode col)
        {
            if (col == null || !col.IsBlock || col.Children == null || col.Children.Count < 3) return null;
            double a, b, c;
            if (!double.TryParse(col.Children[0].Value, NumberStyles.Any, CultureInfo.InvariantCulture, out a)) return null;
            if (!double.TryParse(col.Children[1].Value, NumberStyles.Any, CultureInfo.InvariantCulture, out b)) return null;
            if (!double.TryParse(col.Children[2].Value, NumberStyles.Any, CultureInfo.InvariantCulture, out c)) return null;
            if (a <= 1.0 && b <= 1.0 && c <= 1.0)
                return new int[] { ClampByte((int)(a * 255)), ClampByte((int)(b * 255)), ClampByte((int)(c * 255)) };
            return new int[] { ClampByte((int)a), ClampByte((int)b), ClampByte((int)c) };
        }

        private void LoadStates(string modPath, string vanillaPath)
        {
            bool rep = HasReplacePath(modPath, "history/states");
            string[] roots = rep ? new string[] { modPath } : new string[] { vanillaPath, modPath };
            for (int r = 0; r < roots.Length; r++)
            {
                if (string.IsNullOrEmpty(roots[r])) continue;
                string stDir = Path.Combine(roots[r], "history", "states");
                if (!Directory.Exists(stDir)) continue;
                string[] files;
                try { files = Directory.GetFiles(stDir, "*.txt"); } catch { continue; }
                Array.Sort(files, StringComparer.OrdinalIgnoreCase);
                for (int i = 0; i < files.Length; i++)
                {
                    try
                    {
                        PdxNode root = PdxParser.Parse(File.ReadAllText(files[i], Encoding.UTF8));
                        PdxNode stNode = root.GetChild("state");
                        if (stNode == null || !stNode.IsBlock) continue;
                        int id = stNode.GetInt("id", 0);
                        if (id <= 0) continue;

                        MapStateInfo s = new MapStateInfo();
                        s.Id = id;
                        s.Name = stNode.GetString("name", "STATE_" + id);
                        s.LocName = _locRef.ContainsKey(s.Name) ? _locRef[s.Name] : s.Name;
                        s.RelPath = "history/states/" + Path.GetFileName(files[i]);
                        s.Manpower = stNode.GetInt("manpower", 0);
                        s.StateCategory = stNode.GetString("state_category", "rural");
                        s.LocalSupplies = stNode.GetDouble("local_supplies", 0.0);

                        PdxNode provNode = stNode.GetChild("provinces");
                        if (provNode != null && provNode.Children != null)
                        {
                            for (int j = 0; j < provNode.Children.Count; j++)
                            {
                                int pid;
                                if (int.TryParse(provNode.Children[j].Value, out pid) && pid > 0)
                                    s.Provinces.Add(pid);
                            }
                        }

                        PdxNode resNode = stNode.GetChild("resources");
                        if (resNode != null && resNode.Children != null)
                        {
                            for (int j = 0; j < resNode.Children.Count; j++)
                            {
                                PdxNode ch = resNode.Children[j];
                                int val;
                                if (!string.IsNullOrEmpty(ch.Key) && int.TryParse(ch.Value, out val))
                                    s.Resources[ch.Key] = val;
                            }
                        }

                        PdxNode hist = stNode.GetChild("history");
                        if (hist != null && hist.IsBlock)
                        {
                            s.Owner = hist.GetString("owner", "").ToUpperInvariant();
                            s.Controller = hist.GetString("controller", s.Owner).ToUpperInvariant();
                            if (string.IsNullOrEmpty(s.Controller)) s.Controller = s.Owner;

                            List<PdxNode> coreNodes = hist.GetChildren("add_core_of");
                            for (int j = 0; j < coreNodes.Count; j++)
                            {
                                string tag = (coreNodes[j].Value ?? "").ToUpperInvariant();
                                if (!string.IsNullOrEmpty(tag) && !s.Cores.Contains(tag)) s.Cores.Add(tag);
                            }
                            List<PdxNode> claimNodes = hist.GetChildren("add_claim_by");
                            for (int j = 0; j < claimNodes.Count; j++)
                            {
                                string tag = (claimNodes[j].Value ?? "").ToUpperInvariant();
                                if (!string.IsNullOrEmpty(tag) && !s.Claims.Contains(tag)) s.Claims.Add(tag);
                            }
                            List<PdxNode> vpNodes = hist.GetChildren("victory_points");
                            for (int j = 0; j < vpNodes.Count; j++)
                            {
                                if (vpNodes[j].Children != null && vpNodes[j].Children.Count >= 2)
                                {
                                    int vpid, vval;
                                    if (int.TryParse(vpNodes[j].Children[0].Value, out vpid) &&
                                        int.TryParse(vpNodes[j].Children[1].Value, out vval))
                                        s.VictoryPoints[vpid] = vval;
                                }
                            }
                            PdxNode bld = hist.GetChild("buildings");
                            if (bld != null && bld.Children != null)
                            {
                                for (int j = 0; j < bld.Children.Count; j++)
                                {
                                    PdxNode ch = bld.Children[j];
                                    if (!ch.IsBlock && !string.IsNullOrEmpty(ch.Key))
                                    {
                                        int bv;
                                        if (int.TryParse(ch.Value, out bv)) s.Buildings[ch.Key] = bv;
                                    }
                                }
                            }
                        }

                        // Remove provinces from any previous state with same ID
                        if (_states.ContainsKey(id))
                        {
                            MapStateInfo oldS = _states[id];
                            for (int j = 0; j < oldS.Provinces.Count; j++)
                            {
                                MapProvInfo op;
                                if (_provinces.TryGetValue(oldS.Provinces[j], out op) && op.StateId == id) op.StateId = 0;
                            }
                        }
                        _states[id] = s;
                        for (int j = 0; j < s.Provinces.Count; j++)
                        {
                            MapProvInfo pi;
                            if (_provinces.TryGetValue(s.Provinces[j], out pi)) pi.StateId = id;
                        }
                    }
                    catch { }
                }
            }
        }

        private void LoadRegions(string modPath, string vanillaPath)
        {
            bool rep = HasReplacePath(modPath, "map/strategicregions");
            string[] roots = rep ? new string[] { modPath } : new string[] { vanillaPath, modPath };
            for (int r = 0; r < roots.Length; r++)
            {
                if (string.IsNullOrEmpty(roots[r])) continue;
                string regDir = Path.Combine(roots[r], "map", "strategicregions");
                if (!Directory.Exists(regDir)) continue;
                string[] files;
                try { files = Directory.GetFiles(regDir, "*.txt"); } catch { continue; }
                for (int i = 0; i < files.Length; i++)
                {
                    try
                    {
                        PdxNode root = PdxParser.Parse(File.ReadAllText(files[i], Encoding.UTF8));
                        PdxNode rn = root.GetChild("strategic_region");
                        if (rn == null || !rn.IsBlock) continue;
                        int id = rn.GetInt("id", 0);
                        if (id <= 0) continue;

                        MapRegionInfo reg = new MapRegionInfo();
                        reg.Id = id;
                        reg.Name = rn.GetString("name", "STRATEGICREGION_" + id);
                        reg.LocName = _locRef.ContainsKey(reg.Name) ? _locRef[reg.Name] : reg.Name;
                        reg.RelPath = "map/strategicregions/" + Path.GetFileName(files[i]);
                        reg.NavalTerrain = rn.GetString("naval_terrain", "");
                        int[] rc = HashColor(id * 2654435761L, 70, 210);
                        reg.R = rc[0]; reg.G = rc[1]; reg.B = rc[2];

                        PdxNode pn = rn.GetChild("provinces");
                        if (pn != null && pn.Children != null)
                        {
                            for (int j = 0; j < pn.Children.Count; j++)
                            {
                                int pid;
                                if (int.TryParse(pn.Children[j].Value, out pid) && pid > 0)
                                    reg.Provinces.Add(pid);
                            }
                        }
                        _regions[id] = reg;
                        for (int j = 0; j < reg.Provinces.Count; j++)
                        {
                            MapProvInfo pi;
                            if (_provinces.TryGetValue(reg.Provinces[j], out pi)) pi.RegionId = id;
                        }
                    }
                    catch { }
                }
            }
        }

        private void LoadLogistics(string modPath, string vanillaPath)
        {
            string rw = ResolveMapFile(modPath, vanillaPath, "map/railways.txt");
            if (!string.IsNullOrEmpty(rw))
            {
                try
                {
                    string[] lines = File.ReadAllLines(rw, Encoding.UTF8);
                    for (int i = 0; i < lines.Length && _railways.Count < 1500; i++)
                    {
                        string[] toks = lines[i].Trim().Split(new char[] { ' ', '\t' }, StringSplitOptions.RemoveEmptyEntries);
                        if (toks.Length < 4) continue;
                        List<int> pts = new List<int>();
                        for (int j = 2; j < toks.Length; j++)
                        {
                            int pid;
                            if (int.TryParse(toks[j], out pid) && pid > 0) pts.Add(pid);
                        }
                        if (pts.Count >= 2) _railways.Add(pts.ToArray());
                    }
                }
                catch { }
            }
            string sn = ResolveMapFile(modPath, vanillaPath, "map/supply_nodes.txt");
            if (!string.IsNullOrEmpty(sn))
            {
                try
                {
                    string[] lines = File.ReadAllLines(sn, Encoding.UTF8);
                    for (int i = 0; i < lines.Length && _supplyNodes.Count < 1200; i++)
                    {
                        string[] toks = lines[i].Trim().Split(new char[] { ' ', '\t' }, StringSplitOptions.RemoveEmptyEntries);
                        if (toks.Length >= 2)
                        {
                            int pid;
                            if (int.TryParse(toks[1], out pid) && pid > 0) _supplyNodes.Add(pid);
                        }
                    }
                }
                catch { }
            }
        }

        private void RecomputeStateCentroids()
        {
            foreach (KeyValuePair<int, MapStateInfo> kv in _states)
            {
                MapStateInfo s = kv.Value;
                long sx = 0, sy = 0;
                int cnt = 0;
                for (int i = 0; i < s.Provinces.Count; i++)
                {
                    MapProvInfo p;
                    if (_provinces.TryGetValue(s.Provinces[i], out p) && p.Count > 0)
                    {
                        sx += p.SumX;
                        sy += p.SumY;
                        cnt += p.Count;
                    }
                }
                if (cnt > 0)
                {
                    s.Cx = (int)(sx / cnt);
                    s.Cy = (int)(sy / cnt);
                }
            }
        }

        private void RecomputeBorders()
        {
            if (_provGrid == null) return;
            _borderMask = new byte[GridW * GridH];
            for (int y = 0; y < GridH; y++)
            {
                int row = y * GridW;
                for (int x = 0; x < GridW; x++)
                {
                    int pid = _provGrid[row + x];
                    if (pid == 0) continue;
                    MapProvInfo p;
                    if (!_provinces.TryGetValue(pid, out p)) continue;
                    int sid = p.StateId;
                    string own = "";
                    if (sid > 0 && _states.ContainsKey(sid)) own = _states[sid].Owner;

                    byte level = 0;
                    int[] nbs = new int[2];
                    int nbCount = 0;
                    if (x + 1 < GridW) nbs[nbCount++] = _provGrid[row + x + 1];
                    if (y + 1 < GridH) nbs[nbCount++] = _provGrid[row + GridW + x];
                    for (int k = 0; k < nbCount; k++)
                    {
                        int npid = nbs[k];
                        if (npid == pid) continue;
                        if (level < 1) level = 1;
                        MapProvInfo np;
                        if (!_provinces.TryGetValue(npid, out np)) continue;
                        if (np.StateId != sid)
                        {
                            if (level < 2) level = 2;
                            string nown = (np.StateId > 0 && _states.ContainsKey(np.StateId)) ? _states[np.StateId].Owner : "";
                            if (!string.Equals(own, nown, StringComparison.OrdinalIgnoreCase)) level = 3;
                        }
                    }
                    _borderMask[row + x] = level;
                }
            }
        }

        private static int ClampByte(int v)
        {
            if (v < 0) return 0;
            if (v > 255) return 255;
            return v;
        }

        private static int[] HashColor(long seed, int min, int max)
        {
            unchecked
            {
                ulong h = (ulong)seed;
                h = (h ^ (h >> 30)) * 0xbf58476d1ce4e5b9UL;
                h = (h ^ (h >> 27)) * 0x94d049bb133111ebUL;
                h = h ^ (h >> 31);
                int span = max - min;
                return new int[] {
                    min + (int)(h % (ulong)span),
                    min + (int)((h >> 12) % (ulong)span),
                    min + (int)((h >> 24) % (ulong)span)
                };
            }
        }

        private int[] GetTagColor(string tag)
        {
            if (string.IsNullOrEmpty(tag)) return new int[] { 72, 78, 88 };
            int[] c;
            if (_tagColors.TryGetValue(tag, out c)) return c;
            long h = 0;
            for (int i = 0; i < tag.Length; i++) h = h * 31 + tag[i];
            c = HashColor(h * 1103515245L, 65, 215);
            _tagColors[tag] = c;
            return c;
        }

        private static int[] GetIdeologyColor(string ideo)
        {
            if (string.IsNullOrEmpty(ideo)) return new int[] { 120, 126, 134 };
            string k = ideo.ToLowerInvariant();
            if (k.Contains("libertar")) return new int[] { 125, 28, 38 };
            if (k.Contains("commun") || k.Contains("social")) return new int[] { 196, 42, 42 };
            if (k.Contains("democ")) return new int[] { 48, 118, 204 };
            if (k.Contains("neutral")) return new int[] { 194, 148, 48 };
            if (k.Contains("authorit")) return new int[] { 108, 118, 128 };
            if (k.Contains("techno")) return new int[] { 28, 142, 132 };
            if (k.Contains("fasc")) return new int[] { 112, 56, 28 };
            return new int[] { 140, 145, 152 };
        }

        private static int[] GetTerrainColor(string terrain, string type)
        {
            if (string.Equals(type, "sea", StringComparison.OrdinalIgnoreCase)) return new int[] { 28, 56, 92 };
            if (string.Equals(type, "lake", StringComparison.OrdinalIgnoreCase)) return new int[] { 44, 86, 128 };
            string t = (terrain ?? "plains").ToLowerInvariant();
            if (t == "plains") return new int[] { 132, 156, 96 };
            if (t == "forest") return new int[] { 62, 108, 56 };
            if (t == "hills") return new int[] { 148, 134, 92 };
            if (t == "mountain") return new int[] { 112, 104, 96 };
            if (t == "urban") return new int[] { 140, 142, 150 };
            if (t == "desert") return new int[] { 204, 178, 118 };
            if (t == "jungle") return new int[] { 42, 88, 44 };
            if (t == "marsh") return new int[] { 82, 104, 88 };
            if (t == "lakes") return new int[] { 44, 86, 128 };
            if (t == "ocean") return new int[] { 28, 56, 92 };
            return new int[] { 120, 125, 130 };
        }

        public byte[] RenderModePng(string mode)
        {
            lock (_lock)
            {
                if (!_loaded || _provGrid == null) return new byte[0];
                string m = (mode ?? "political").ToLowerInvariant();
                byte[] pixels = new byte[GridW * GridH * 4];
                int maxMp = 1;
                foreach (KeyValuePair<int, MapStateInfo> kv in _states)
                    if (kv.Value.Manpower > maxMp) maxMp = kv.Value.Manpower;

                for (int i = 0; i < _provGrid.Length; i++)
                {
                    int pid = _provGrid[i];
                    int px = i * 4;
                    if (pid == 0)
                    {
                        pixels[px] = 48; pixels[px + 1] = 28; pixels[px + 2] = 18; pixels[px + 3] = 255;
                        continue;
                    }
                    MapProvInfo p;
                    if (!_provinces.TryGetValue(pid, out p))
                    {
                        pixels[px] = 48; pixels[px + 1] = 28; pixels[px + 2] = 18; pixels[px + 3] = 255;
                        continue;
                    }
                    bool isWater = string.Equals(p.Type, "sea", StringComparison.OrdinalIgnoreCase) ||
                                   string.Equals(p.Type, "lake", StringComparison.OrdinalIgnoreCase);

                    int r = 30, g = 58, b = 94;
                    if (m == "provinces")
                    {
                        r = p.R; g = p.G; b = p.B;
                    }
                    else if (m == "regions")
                    {
                        MapRegionInfo reg;
                        if (p.RegionId > 0 && _regions.TryGetValue(p.RegionId, out reg)) { r = reg.R; g = reg.G; b = reg.B; }
                        else if (isWater) { r = 26; g = 50; b = 82; }
                        else { r = 90; g = 96; b = 104; }
                    }
                    else if (isWater)
                    {
                        r = string.Equals(p.Type, "lake", StringComparison.OrdinalIgnoreCase) ? 44 : 26;
                        g = string.Equals(p.Type, "lake", StringComparison.OrdinalIgnoreCase) ? 84 : 52;
                        b = string.Equals(p.Type, "lake", StringComparison.OrdinalIgnoreCase) ? 124 : 84;
                    }
                    else if (m == "terrain")
                    {
                        int[] tc = GetTerrainColor(p.Terrain, p.Type);
                        r = tc[0]; g = tc[1]; b = tc[2];
                    }
                    else
                    {
                        MapStateInfo st = null;
                        if (p.StateId > 0) _states.TryGetValue(p.StateId, out st);
                        if (m == "political")
                        {
                            int[] tc = st != null ? GetTagColor(st.Owner) : new int[] { 78, 82, 88 };
                            r = tc[0]; g = tc[1]; b = tc[2];
                        }
                        else if (m == "states")
                        {
                            int[] sc = st != null ? HashColor(st.Id * 2654435761L, 68, 212) : new int[] { 78, 82, 88 };
                            r = sc[0]; g = sc[1]; b = sc[2];
                        }
                        else if (m == "ideology")
                        {
                            string ideo = "";
                            if (st != null && !string.IsNullOrEmpty(st.Owner)) _tagIdeologies.TryGetValue(st.Owner, out ideo);
                            int[] ic = GetIdeologyColor(ideo);
                            r = ic[0]; g = ic[1]; b = ic[2];
                        }
                        else if (m == "resources")
                        {
                            int total = 0;
                            if (st != null) foreach (KeyValuePair<string, int> rk in st.Resources) total += rk.Value;
                            double t = Math.Min(1.0, total / 60.0);
                            r = ClampByte((int)(52 + t * 188));
                            g = ClampByte((int)(56 + t * 136));
                            b = ClampByte((int)(62 - t * 24));
                        }
                        else if (m == "buildings" || m == "supply")
                        {
                            int score = 0;
                            if (st != null)
                            {
                                int infra = st.Buildings.ContainsKey("infrastructure") ? st.Buildings["infrastructure"] : 0;
                                int civ = st.Buildings.ContainsKey("industrial_complex") ? st.Buildings["industrial_complex"] : 0;
                                int mil = st.Buildings.ContainsKey("arms_factory") ? st.Buildings["arms_factory"] : 0;
                                int doc = st.Buildings.ContainsKey("dockyard") ? st.Buildings["dockyard"] : 0;
                                score = m == "supply" ? infra : (civ + mil + doc);
                            }
                            double t = m == "supply" ? Math.Min(1.0, score / 5.0) : Math.Min(1.0, score / 14.0);
                            if (m == "supply")
                            {
                                r = ClampByte((int)(62 - t * 18));
                                g = ClampByte((int)(58 + t * 140));
                                b = ClampByte((int)(64 + t * 62));
                            }
                            else
                            {
                                r = ClampByte((int)(58 + t * 172));
                                g = ClampByte((int)(62 + t * 102));
                                b = ClampByte((int)(70 - t * 30));
                            }
                        }
                        else if (m == "manpower")
                        {
                            int mp = st != null ? st.Manpower : 0;
                            double t = Math.Min(1.0, Math.Sqrt((double)mp / maxMp));
                            r = ClampByte((int)(48 + t * 180));
                            g = ClampByte((int)(58 + t * 165));
                            b = ClampByte((int)(72 - t * 35));
                        }
                    }

                    byte brd = _borderMask != null ? _borderMask[i] : (byte)0;
                    if (brd == 3 && !isWater) { r = r / 3; g = g / 3; b = b / 3; }
                    else if (brd == 2 && !isWater && m != "political") { r = (int)(r * 0.55); g = (int)(g * 0.55); b = (int)(b * 0.55); }
                    else if (brd == 2 && !isWater) { r = (int)(r * 0.80); g = (int)(g * 0.80); b = (int)(b * 0.80); }
                    else if (brd == 1 && m == "provinces") { r = (int)(r * 0.60); g = (int)(g * 0.60); b = (int)(b * 0.60); }

                    pixels[px] = (byte)b;
                    pixels[px + 1] = (byte)g;
                    pixels[px + 2] = (byte)r;
                    pixels[px + 3] = 255;
                }

                using (Bitmap outBmp = new Bitmap(GridW, GridH, PixelFormat.Format32bppArgb))
                {
                    BitmapData bd = outBmp.LockBits(new Rectangle(0, 0, GridW, GridH), ImageLockMode.WriteOnly, PixelFormat.Format32bppArgb);
                    Marshal.Copy(pixels, 0, bd.Scan0, pixels.Length);
                    outBmp.UnlockBits(bd);
                    using (MemoryStream ms = new MemoryStream())
                    {
                        outBmp.Save(ms, ImageFormat.Png);
                        return ms.ToArray();
                    }
                }
            }
        }

        private Dictionary<string, object> StateToDict(MapStateInfo s)
        {
            Dictionary<string, object> bld = new Dictionary<string, object>();
            for (int i = 0; i < BUILDING_KEYS.Length; i++)
                bld[BUILDING_KEYS[i]] = s.Buildings.ContainsKey(BUILDING_KEYS[i]) ? s.Buildings[BUILDING_KEYS[i]] : 0;

            Dictionary<string, object> res = new Dictionary<string, object>();
            for (int i = 0; i < RESOURCE_KEYS.Length; i++)
                res[RESOURCE_KEYS[i]] = s.Resources.ContainsKey(RESOURCE_KEYS[i]) ? s.Resources[RESOURCE_KEYS[i]] : 0;

            List<Dictionary<string, object>> vps = new List<Dictionary<string, object>>();
            foreach (KeyValuePair<int, int> vp in s.VictoryPoints)
                vps.Add(new Dictionary<string, object> { { "prov", vp.Key }, { "value", vp.Value } });

            return new Dictionary<string, object>
            {
                { "id", s.Id },
                { "name", s.Name },
                { "loc_name", s.LocName },
                { "rel_path", s.RelPath },
                { "manpower", s.Manpower },
                { "state_category", s.StateCategory },
                { "owner", s.Owner },
                { "controller", s.Controller },
                { "cores", s.Cores },
                { "claims", s.Claims },
                { "provinces", s.Provinces },
                { "victory_points", vps },
                { "buildings", bld },
                { "resources", res },
                { "cx", s.Cx },
                { "cy", s.Cy }
            };
        }

        public Dictionary<string, object> GetSummary()
        {
            lock (_lock)
            {
                if (!_loaded)
                    return new Dictionary<string, object> { { "ok", false }, { "error", "Mappa non disponibile: controlla il percorso di HOI4 Vanilla o della Mod." } };

                Dictionary<string, long> nsx = new Dictionary<string, long>(StringComparer.OrdinalIgnoreCase);
                Dictionary<string, long> nsy = new Dictionary<string, long>(StringComparer.OrdinalIgnoreCase);
                Dictionary<string, int> nsc = new Dictionary<string, int>(StringComparer.OrdinalIgnoreCase);
                List<Dictionary<string, object>> vps = new List<Dictionary<string, object>>();

                foreach (KeyValuePair<int, MapStateInfo> kv in _states)
                {
                    MapStateInfo s = kv.Value;
                    if (!string.IsNullOrEmpty(s.Owner) && s.Cx > 0)
                    {
                        if (!nsx.ContainsKey(s.Owner)) { nsx[s.Owner] = 0; nsy[s.Owner] = 0; nsc[s.Owner] = 0; }
                        nsx[s.Owner] += s.Cx;
                        nsy[s.Owner] += s.Cy;
                        nsc[s.Owner] = nsc[s.Owner] + 1;
                    }
                    foreach (KeyValuePair<int, int> vp in s.VictoryPoints)
                    {
                        MapProvInfo p;
                        if (_provinces.TryGetValue(vp.Key, out p) && p.Cx > 0)
                            vps.Add(new Dictionary<string, object> { { "prov", vp.Key }, { "state", s.Id }, { "value", vp.Value }, { "cx", p.Cx }, { "cy", p.Cy } });
                    }
                }

                List<Dictionary<string, object>> nations = new List<Dictionary<string, object>>();
                foreach (KeyValuePair<string, int> kv in nsc)
                {
                    string tag = kv.Key;
                    int[] col = GetTagColor(tag);
                    string ideo = _tagIdeologies.ContainsKey(tag) ? _tagIdeologies[tag] : "";
                    nations.Add(new Dictionary<string, object>
                    {
                        { "tag", tag },
                        { "name", _locRef.ContainsKey(tag) ? _locRef[tag] : tag },
                        { "color", string.Format("#{0:X2}{1:X2}{2:X2}", col[0], col[1], col[2]) },
                        { "ideology", ideo },
                        { "states", kv.Value },
                        { "cx", (int)(nsx[tag] / kv.Value) },
                        { "cy", (int)(nsy[tag] / kv.Value) }
                    });
                }
                nations.Sort((a, b) => string.Compare(Convert.ToString(a["tag"]), Convert.ToString(b["tag"]), StringComparison.OrdinalIgnoreCase));

                List<Dictionary<string, object>> regions = new List<Dictionary<string, object>>();
                foreach (KeyValuePair<int, MapRegionInfo> kv in _regions)
                {
                    MapRegionInfo rg = kv.Value;
                    regions.Add(new Dictionary<string, object>
                    {
                        { "id", rg.Id },
                        { "name", rg.LocName },
                        { "color", string.Format("#{0:X2}{1:X2}{2:X2}", rg.R, rg.G, rg.B) },
                        { "prov_count", rg.Provinces.Count }
                    });
                }
                regions.Sort((a, b) => Convert.ToInt32(a["id"]).CompareTo(Convert.ToInt32(b["id"])));

                List<List<int[]>> railPts = new List<List<int[]>>();
                for (int i = 0; i < _railways.Count; i++)
                {
                    List<int[]> line = new List<int[]>();
                    for (int j = 0; j < _railways[i].Length; j++)
                    {
                        MapProvInfo p;
                        if (_provinces.TryGetValue(_railways[i][j], out p) && p.Cx > 0)
                            line.Add(new int[] { p.Cx, p.Cy });
                    }
                    if (line.Count >= 2) railPts.Add(line);
                }

                List<int[]> snPts = new List<int[]>();
                for (int i = 0; i < _supplyNodes.Count; i++)
                {
                    MapProvInfo p;
                    if (_provinces.TryGetValue(_supplyNodes[i], out p) && p.Cx > 0)
                        snPts.Add(new int[] { p.Cx, p.Cy });
                }

                return new Dictionary<string, object>
                {
                    { "ok", true },
                    { "width", GridW },
                    { "height", GridH },
                    { "revision", _revision },
                    { "pending_count", PendingDraftCount() },
                    { "stats", new Dictionary<string, object> {
                        { "provinces", _provinces.Count },
                        { "states", _states.Count },
                        { "regions", _regions.Count },
                        { "nations", nations.Count }
                    }},
                    { "nations", nations },
                    { "regions", regions },
                    { "victory_points", vps },
                    { "railways", railPts },
                    { "supply_nodes", snPts },
                    { "terrains", TERRAIN_LIST },
                    { "state_categories", STATE_CATEGORIES }
                };
            }
        }

        public Dictionary<string, object> Pick(int x, int y)
        {
            lock (_lock)
            {
                if (!_loaded || _provGrid == null || x < 0 || y < 0 || x >= GridW || y >= GridH)
                    return new Dictionary<string, object> { { "ok", false } };

                int pid = _provGrid[y * GridW + x];
                if (pid <= 0 || !_provinces.ContainsKey(pid))
                    return new Dictionary<string, object> { { "ok", false } };

                MapProvInfo p = _provinces[pid];
                Dictionary<string, object> provDict = new Dictionary<string, object>
                {
                    { "id", p.Id },
                    { "type", p.Type },
                    { "coastal", p.Coastal },
                    { "terrain", p.Terrain },
                    { "continent", p.Continent },
                    { "state_id", p.StateId },
                    { "region_id", p.RegionId },
                    { "color", string.Format("#{0:X2}{1:X2}{2:X2}", p.R, p.G, p.B) }
                };

                object stateObj = null;
                if (p.StateId > 0 && _states.ContainsKey(p.StateId))
                    stateObj = StateToDict(_states[p.StateId]);

                object regObj = null;
                if (p.RegionId > 0 && _regions.ContainsKey(p.RegionId))
                {
                    MapRegionInfo rg = _regions[p.RegionId];
                    regObj = new Dictionary<string, object> { { "id", rg.Id }, { "name", rg.LocName }, { "rel_path", rg.RelPath }, { "naval_terrain", rg.NavalTerrain }, { "prov_count", rg.Provinces.Count } };
                }

                return new Dictionary<string, object> { { "ok", true }, { "province", provDict }, { "state", stateObj }, { "region", regObj } };
            }
        }

        private string SerializeState(MapStateInfo s)
        {
            StringBuilder sb = new StringBuilder();
            sb.Append("state = {\n");
            sb.Append("\tid = ").Append(s.Id).Append("\n");
            sb.Append("\tname = \"").Append(s.Name).Append("\"\n");
            sb.Append("\tmanpower = ").Append(s.Manpower).Append("\n");
            sb.Append("\tstate_category = ").Append(s.StateCategory).Append("\n");
            if (s.LocalSupplies > 0)
                sb.Append("\tlocal_supplies = ").Append(s.LocalSupplies.ToString("0.##", CultureInfo.InvariantCulture)).Append("\n");

            if (s.Resources.Count > 0)
            {
                bool any = false;
                foreach (KeyValuePair<string, int> rk in s.Resources) if (rk.Value > 0) any = true;
                if (any)
                {
                    sb.Append("\tresources = {\n");
                    foreach (KeyValuePair<string, int> rk in s.Resources)
                        if (rk.Value > 0) sb.Append("\t\t").Append(rk.Key).Append(" = ").Append(rk.Value).Append("\n");
                    sb.Append("\t}\n");
                }
            }

            sb.Append("\thistory = {\n");
            if (!string.IsNullOrEmpty(s.Owner)) sb.Append("\t\towner = ").Append(s.Owner).Append("\n");
            if (!string.IsNullOrEmpty(s.Controller) && !string.Equals(s.Controller, s.Owner, StringComparison.OrdinalIgnoreCase))
                sb.Append("\t\tcontroller = ").Append(s.Controller).Append("\n");
            for (int i = 0; i < s.Cores.Count; i++)
                sb.Append("\t\tadd_core_of = ").Append(s.Cores[i]).Append("\n");
            for (int i = 0; i < s.Claims.Count; i++)
                sb.Append("\t\tadd_claim_by = ").Append(s.Claims[i]).Append("\n");
            foreach (KeyValuePair<int, int> vp in s.VictoryPoints)
                if (vp.Value > 0) sb.Append("\t\tvictory_points = { ").Append(vp.Key).Append(" ").Append(vp.Value).Append(" }\n");

            if (s.Buildings.Count > 0)
            {
                bool anyB = false;
                foreach (KeyValuePair<string, int> bk in s.Buildings) if (bk.Value > 0) anyB = true;
                if (anyB)
                {
                    sb.Append("\t\tbuildings = {\n");
                    foreach (KeyValuePair<string, int> bk in s.Buildings)
                        if (bk.Value > 0) sb.Append("\t\t\t").Append(bk.Key).Append(" = ").Append(bk.Value).Append("\n");
                    sb.Append("\t\t}\n");
                }
            }
            sb.Append("\t}\n");

            sb.Append("\tprovinces = {\n\t\t");
            for (int i = 0; i < s.Provinces.Count; i++)
                sb.Append(s.Provinces[i]).Append(" ");
            sb.Append("\n\t}\n");
            sb.Append("}\n");
            return sb.ToString();
        }

        private void WriteStateFile(MapStateInfo s, string modPath)
        {
            string rel = string.IsNullOrEmpty(s.RelPath) ? ("history/states/" + s.Id + "-State.txt") : s.RelPath;
            string dest = Path.Combine(modPath, rel.Replace('/', Path.DirectorySeparatorChar));
            PdxParser.WriteUtf8NoBom(dest, SerializeState(s));
        }

        private void WriteDefinitionsFile(string modPath)
        {
            List<int> ids = new List<int>(_provinces.Keys);
            ids.Sort();
            StringBuilder sb = new StringBuilder();
            for (int i = 0; i < ids.Count; i++)
            {
                MapProvInfo p = _provinces[ids[i]];
                sb.Append(p.Id).Append(';').Append(p.R).Append(';').Append(p.G).Append(';').Append(p.B).Append(';')
                  .Append(p.Type).Append(';').Append(p.Coastal ? "true" : "false").Append(';')
                  .Append(p.Terrain).Append(';').Append(p.Continent).Append('\n');
            }
            string dest = Path.Combine(modPath, "map", "definition.csv");
            PdxParser.WriteUtf8NoBom(dest, sb.ToString());
        }

        private void WriteProvincesBmp(string modPath)
        {
            if (_provGrid == null || string.IsNullOrEmpty(modPath)) return;
            string mapDir = Path.Combine(modPath, "map");
            Directory.CreateDirectory(mapDir);
            string dest = Path.Combine(mapDir, "provinces.bmp");
            using (Bitmap outBmp = new Bitmap(GridW, GridH, PixelFormat.Format24bppRgb))
            {
                Rectangle rect = new Rectangle(0, 0, GridW, GridH);
                BitmapData bd = outBmp.LockBits(rect, ImageLockMode.WriteOnly, PixelFormat.Format24bppRgb);
                try
                {
                    int stride = bd.Stride;
                    byte[] raw = new byte[Math.Abs(stride) * GridH];
                    for (int y = 0; y < GridH; y++)
                    {
                        int rowOff = y * stride;
                        int gRow = y * GridW;
                        for (int x = 0; x < GridW; x++)
                        {
                            int pid = _provGrid[gRow + x];
                            int idx = rowOff + x * 3;
                            MapProvInfo pi;
                            if (pid > 0 && _provinces.TryGetValue(pid, out pi))
                            {
                                raw[idx] = (byte)pi.B;
                                raw[idx + 1] = (byte)pi.G;
                                raw[idx + 2] = (byte)pi.R;
                            }
                        }
                    }
                    Marshal.Copy(raw, 0, bd.Scan0, raw.Length);
                }
                finally { outBmp.UnlockBits(bd); }
                outBmp.Save(dest, ImageFormat.Bmp);
            }
        }

        public Dictionary<string, object> CreateProvince(Dictionary<string, object> body, string modPath)
        {
            lock (_lock)
            {
                if (string.IsNullOrEmpty(modPath)) return new Dictionary<string, object> { { "ok", false }, { "error", "Seleziona prima una Mod." } };
                int nextId = 1;
                foreach (int k in _provinces.Keys) if (k >= nextId) nextId = k + 1;

                Random rnd = new Random(nextId * 7919 + Environment.TickCount);
                int r = 100, g = 150, b = 200;
                for (int tries = 0; tries < 5000; tries++)
                {
                    r = rnd.Next(30, 236);
                    g = rnd.Next(30, 236);
                    b = rnd.Next(30, 236);
                    int key = (r << 16) | (g << 8) | b;
                    if (!_rgbToProv.ContainsKey(key)) break;
                }

                MapProvInfo p = new MapProvInfo();
                p.Id = nextId;
                p.R = r; p.G = g; p.B = b;
                p.Type = body.ContainsKey("type") ? Convert.ToString(body["type"]).Trim() : "land";
                p.Coastal = body.ContainsKey("coastal") && Convert.ToBoolean(body["coastal"]);
                p.Terrain = body.ContainsKey("terrain") ? Convert.ToString(body["terrain"]).Trim() : "plains";
                p.Continent = body.ContainsKey("continent") ? Convert.ToInt32(body["continent"]) : 1;
                int sid = body.ContainsKey("state_id") ? Convert.ToInt32(body["state_id"]) : 0;
                if (sid > 0 && _states.ContainsKey(sid))
                {
                    p.StateId = sid;
                    if (!_states[sid].Provinces.Contains(nextId)) _states[sid].Provinces.Add(nextId);
                    _dirtyStates.Add(sid);
                }

                _provinces[nextId] = p;
                _rgbToProv[(r << 16) | (g << 8) | b] = nextId;
                _dirtyDefinitions = true;
                _revision++;

                return new Dictionary<string, object>
                {
                    { "ok", true },
                    { "revision", _revision },
                    { "pending_count", PendingDraftCount() },
                    { "province", new Dictionary<string, object> {
                        { "id", p.Id }, { "type", p.Type }, { "coastal", p.Coastal },
                        { "terrain", p.Terrain }, { "continent", p.Continent },
                        { "state_id", p.StateId }, { "region_id", p.RegionId },
                        { "color", string.Format("#{0:X2}{1:X2}{2:X2}", p.R, p.G, p.B) }
                    }}
                };
            }
        }

        private void StampDisk(int cx, int cy, int rad, ushort targetPid, HashSet<int> touched, List<int[]> diff)
        {
            int r2 = rad * rad;
            int minX = Math.Max(0, cx - rad);
            int maxX = Math.Min(GridW - 1, cx + rad);
            int minY = Math.Max(0, cy - rad);
            int maxY = Math.Min(GridH - 1, cy + rad);
            for (int y = minY; y <= maxY; y++)
            {
                int dy = y - cy;
                int row = y * GridW;
                for (int x = minX; x <= maxX; x++)
                {
                    int dx = x - cx;
                    if (dx * dx + dy * dy > r2) continue;
                    int idx = row + x;
                    if (touched.Contains(idx)) continue;
                    ushort oldPid = _provGrid[idx];
                    if (oldPid == targetPid) continue;
                    touched.Add(idx);
                    diff.Add(new int[] { idx, oldPid });
                    _provGrid[idx] = targetPid;
                }
            }
        }

        private void StampLine(int x0, int y0, int x1, int y1, int rad, ushort targetPid, HashSet<int> touched, List<int[]> diff)
        {
            int dx = Math.Abs(x1 - x0), sx = x0 < x1 ? 1 : -1;
            int dy = -Math.Abs(y1 - y0), sy = y0 < y1 ? 1 : -1;
            int err = dx + dy;
            while (true)
            {
                StampDisk(x0, y0, rad, targetPid, touched, diff);
                if (x0 == x1 && y0 == y1) break;
                int e2 = 2 * err;
                if (e2 >= dy) { err += dy; x0 += sx; }
                if (e2 <= dx) { err += dx; y0 += sy; }
            }
        }

        public Dictionary<string, object> DrawProvince(Dictionary<string, object> body, string modPath)
        {
            lock (_lock)
            {
                if (string.IsNullOrEmpty(modPath)) return new Dictionary<string, object> { { "ok", false }, { "error", "Seleziona prima una Mod." } };
                if (!_loaded || _provGrid == null) return new Dictionary<string, object> { { "ok", false }, { "error", "Mappa non caricata." } };
                int provId = body.ContainsKey("prov_id") ? Convert.ToInt32(body["prov_id"]) : 0;
                if (provId <= 0 || !_provinces.ContainsKey(provId))
                    return new Dictionary<string, object> { { "ok", false }, { "error", "Seleziona o crea prima una provincia." } };

                string tool = body.ContainsKey("tool") ? Convert.ToString(body["tool"]).ToLowerInvariant() : "brush";
                int rad = body.ContainsKey("radius") ? Math.Max(0, Math.Min(25, Convert.ToInt32(body["radius"]))) : 2;
                ArrayList rawPts = body.ContainsKey("points") ? (body["points"] as ArrayList) : null;
                List<int[]> pts = new List<int[]>();
                if (rawPts != null)
                {
                    foreach (object o in rawPts)
                    {
                        ArrayList pair = o as ArrayList;
                        if (pair != null && pair.Count >= 2)
                            pts.Add(new int[] { Convert.ToInt32(pair[0]), Convert.ToInt32(pair[1]) });
                    }
                }
                if (pts.Count == 0) return new Dictionary<string, object> { { "ok", false }, { "error", "Nessun punto di disegno." } };

                HashSet<int> touched = new HashSet<int>();
                List<int[]> diff = new List<int[]>();
                ushort targetPid = (ushort)provId;

                if (tool == "brush")
                {
                    StampDisk(pts[0][0], pts[0][1], rad, targetPid, touched, diff);
                    for (int i = 1; i < pts.Count; i++)
                        StampLine(pts[i - 1][0], pts[i - 1][1], pts[i][0], pts[i][1], rad, targetPid, touched, diff);
                }
                else if (tool == "line" && pts.Count >= 2)
                {
                    StampLine(pts[0][0], pts[0][1], pts[1][0], pts[1][1], rad, targetPid, touched, diff);
                }
                else if (tool == "polygon" && pts.Count >= 3)
                {
                    int minY = GridH - 1, maxY = 0;
                    for (int i = 0; i < pts.Count; i++)
                    {
                        if (pts[i][1] < minY) minY = pts[i][1];
                        if (pts[i][1] > maxY) maxY = pts[i][1];
                    }
                    minY = Math.Max(0, minY);
                    maxY = Math.Min(GridH - 1, maxY);
                    List<int> nodeX = new List<int>();
                    for (int y = minY; y <= maxY; y++)
                    {
                        nodeX.Clear();
                        int j = pts.Count - 1;
                        for (int i = 0; i < pts.Count; i++)
                        {
                            if ((pts[i][1] < y && pts[j][1] >= y) || (pts[j][1] < y && pts[i][1] >= y))
                                nodeX.Add((int)(pts[i][0] + (double)(y - pts[i][1]) / (pts[j][1] - pts[i][1]) * (pts[j][0] - pts[i][0])));
                            j = i;
                        }
                        nodeX.Sort();
                        int row = y * GridW;
                        for (int i = 0; i + 1 < nodeX.Count; i += 2)
                        {
                            int sx = Math.Max(0, nodeX[i]);
                            int ex = Math.Min(GridW - 1, nodeX[i + 1]);
                            for (int x = sx; x <= ex; x++)
                            {
                                int idx = row + x;
                                ushort oldPid = _provGrid[idx];
                                if (oldPid != targetPid && !touched.Contains(idx))
                                {
                                    touched.Add(idx);
                                    diff.Add(new int[] { idx, oldPid });
                                    _provGrid[idx] = targetPid;
                                }
                            }
                        }
                    }
                }
                else if (tool == "bucket")
                {
                    int sx = Math.Max(0, Math.Min(GridW - 1, pts[0][0]));
                    int sy = Math.Max(0, Math.Min(GridH - 1, pts[0][1]));
                    ushort startPid = _provGrid[sy * GridW + sx];
                    if (startPid != targetPid)
                    {
                        Queue<int> q = new Queue<int>();
                        int startIdx = sy * GridW + sx;
                        q.Enqueue(startIdx);
                        touched.Add(startIdx);
                        int cap = 150000;
                        while (q.Count > 0 && diff.Count < cap)
                        {
                            int cur = q.Dequeue();
                            diff.Add(new int[] { cur, startPid });
                            _provGrid[cur] = targetPid;
                            int cx = cur % GridW;
                            int cy = cur / GridW;
                            if (cx > 0 && !touched.Contains(cur - 1) && _provGrid[cur - 1] == startPid) { touched.Add(cur - 1); q.Enqueue(cur - 1); }
                            if (cx + 1 < GridW && !touched.Contains(cur + 1) && _provGrid[cur + 1] == startPid) { touched.Add(cur + 1); q.Enqueue(cur + 1); }
                            if (cy > 0 && !touched.Contains(cur - GridW) && _provGrid[cur - GridW] == startPid) { touched.Add(cur - GridW); q.Enqueue(cur - GridW); }
                            if (cy + 1 < GridH && !touched.Contains(cur + GridW) && _provGrid[cur + GridW] == startPid) { touched.Add(cur + GridW); q.Enqueue(cur + GridW); }
                        }
                    }
                }

                if (diff.Count > 0)
                {
                    _drawUndoStack.Push(diff);
                    if (_drawUndoStack.Count > 20)
                    {
                        List<List<int[]>> tmp = new List<List<int[]>>(_drawUndoStack);
                        tmp.RemoveAt(tmp.Count - 1);
                        tmp.Reverse();
                        _drawUndoStack = new Stack<List<int[]>>(tmp);
                    }
                    RecomputeBorders();
                    _dirtyProvincesBmp = true;
                    _revision++;
                }

                return new Dictionary<string, object> { { "ok", true }, { "revision", _revision }, { "changed_pixels", diff.Count }, { "undo_count", _drawUndoStack.Count }, { "pending_count", PendingDraftCount() } };
            }
        }

        public Dictionary<string, object> UndoProvinceDraw(string modPath)
        {
            lock (_lock)
            {
                if (_drawUndoStack.Count == 0)
                    return new Dictionary<string, object> { { "ok", false }, { "error", "Nessun tratto da annullare." } };
                List<int[]> diff = _drawUndoStack.Pop();
                for (int i = 0; i < diff.Count; i++)
                    _provGrid[diff[i][0]] = (ushort)diff[i][1];
                RecomputeBorders();
                _dirtyProvincesBmp = true;
                _revision++;
                return new Dictionary<string, object> { { "ok", true }, { "revision", _revision }, { "undo_count", _drawUndoStack.Count }, { "pending_count", PendingDraftCount() } };
            }
        }

        public Dictionary<string, object> ApplyMapDraft(string modPath)
        {
            lock (_lock)
            {
                if (string.IsNullOrEmpty(modPath))
                    return new Dictionary<string, object> { { "ok", false }, { "error", "Seleziona prima una Mod." } };
                int written = 0;
                foreach (int sid in _dirtyStates)
                {
                    MapStateInfo s;
                    if (_states.TryGetValue(sid, out s)) { WriteStateFile(s, modPath); written++; }
                }
                foreach (int rid in _dirtyRegions)
                {
                    MapRegionInfo rg;
                    if (_regions.TryGetValue(rid, out rg)) { WriteRegionFile(rg, modPath); written++; }
                }
                if (_dirtyDefinitions) { WriteDefinitionsFile(modPath); written++; }
                if (_dirtyProvincesBmp) { WriteProvincesBmp(modPath); written++; }
                if (_dirtyLoc.Count > 0)
                {
                    string locPath = Path.Combine(modPath, "localisation", "english", "pax_ferrea_map_names_l_english.yml");
                    Dictionary<string, string> existing = new Dictionary<string, string>(StringComparer.OrdinalIgnoreCase);
                    if (File.Exists(locPath))
                    {
                        try
                        {
                            string[] lines = File.ReadAllLines(locPath, Encoding.UTF8);
                            for (int i = 0; i < lines.Length; i++)
                            {
                                string ln = lines[i].TrimStart('\uFEFF').Trim();
                                int col = ln.IndexOf(':');
                                int q1 = ln.IndexOf('"');
                                int q2 = ln.LastIndexOf('"');
                                if (col > 0 && q1 > col && q2 > q1)
                                    existing[ln.Substring(0, col).Trim()] = ln.Substring(q1 + 1, q2 - q1 - 1);
                            }
                        }
                        catch { }
                    }
                    foreach (KeyValuePair<string, string> kv in _dirtyLoc) existing[kv.Key] = kv.Value;
                    StringBuilder yml = new StringBuilder();
                    yml.Append("l_english:\n");
                    foreach (KeyValuePair<string, string> kv in existing)
                        yml.Append(" ").Append(kv.Key).Append(":0 \"").Append((kv.Value ?? "").Replace("\"", "\\\"")).Append("\"\n");
                    PdxParser.WriteUtf8Bom(locPath, yml.ToString());
                    written++;
                }
                _dirtyStates.Clear();
                _dirtyRegions.Clear();
                _dirtyDefinitions = false;
                _dirtyProvincesBmp = false;
                _dirtyLoc.Clear();
                return new Dictionary<string, object> { { "ok", true }, { "written", written }, { "pending_count", 0 } };
            }
        }

        public Dictionary<string, object> SaveRegion(Dictionary<string, object> body, string modPath)
        {
            lock (_lock)
            {
                if (string.IsNullOrEmpty(modPath)) return new Dictionary<string, object> { { "ok", false }, { "error", "Seleziona prima una Mod." } };
                int id = body.ContainsKey("id") ? Convert.ToInt32(body["id"]) : 0;
                MapRegionInfo rg;
                if (!_regions.TryGetValue(id, out rg))
                    return new Dictionary<string, object> { { "ok", false }, { "error", "Regione non trovata: " + id } };
                if (body.ContainsKey("loc_name"))
                {
                    string ln = Convert.ToString(body["loc_name"]).Trim();
                    if (!string.IsNullOrEmpty(ln))
                    {
                        rg.LocName = ln;
                        _locRef[rg.Name] = ln;
                        _dirtyLoc[rg.Name] = ln;
                    }
                }
                if (body.ContainsKey("naval_terrain")) rg.NavalTerrain = Convert.ToString(body["naval_terrain"]).Trim();
                _dirtyRegions.Add(rg.Id);
                _revision++;
                return new Dictionary<string, object> { { "ok", true }, { "revision", _revision }, { "pending_count", PendingDraftCount() }, { "region", new Dictionary<string, object> { { "id", rg.Id }, { "name", rg.LocName }, { "naval_terrain", rg.NavalTerrain }, { "prov_count", rg.Provinces.Count } } } };
            }
        }

        public Dictionary<string, object> DiscardMapDraft()
        {
            Invalidate();
            return new Dictionary<string, object> { { "ok", true }, { "pending_count", 0 } };
        }

        private void WriteRegionFile(MapRegionInfo reg, string modPath)
        {
            StringBuilder sb = new StringBuilder();
            sb.Append("strategic_region = {\n");
            sb.Append("\tid = ").Append(reg.Id).Append("\n");
            sb.Append("\tname = \"").Append(reg.Name).Append("\"\n");
            if (!string.IsNullOrEmpty(reg.NavalTerrain))
                sb.Append("\tnaval_terrain = ").Append(reg.NavalTerrain).Append("\n");
            sb.Append("\tprovinces = {\n\t\t");
            for (int i = 0; i < reg.Provinces.Count; i++) sb.Append(reg.Provinces[i]).Append(" ");
            sb.Append("\n\t}\n}\n");
            string rel = string.IsNullOrEmpty(reg.RelPath) ? ("map/strategicregions/" + reg.Id + "-region.txt") : reg.RelPath;
            PdxParser.WriteUtf8NoBom(Path.Combine(modPath, rel.Replace('/', Path.DirectorySeparatorChar)), sb.ToString());
        }

        public Dictionary<string, object> SaveState(Dictionary<string, object> body, string modPath)
        {
            lock (_lock)
            {
                if (string.IsNullOrEmpty(modPath)) return new Dictionary<string, object> { { "ok", false }, { "error", "Seleziona prima una Mod." } };
                int id = body.ContainsKey("id") ? Convert.ToInt32(body["id"]) : 0;
                MapStateInfo s;
                if (!_states.TryGetValue(id, out s))
                    return new Dictionary<string, object> { { "ok", false }, { "error", "Stato non trovato: " + id } };

                if (body.ContainsKey("loc_name"))
                {
                    string ln = Convert.ToString(body["loc_name"]).Trim();
                    if (!string.IsNullOrEmpty(ln) && ln != s.LocName)
                    {
                        s.LocName = ln;
                        _locRef[s.Name] = ln;
                        _dirtyLoc[s.Name] = ln;
                    }
                }
                if (body.ContainsKey("owner")) s.Owner = Convert.ToString(body["owner"]).Trim().ToUpperInvariant();
                if (body.ContainsKey("controller")) s.Controller = Convert.ToString(body["controller"]).Trim().ToUpperInvariant();
                if (string.IsNullOrEmpty(s.Controller)) s.Controller = s.Owner;
                if (body.ContainsKey("manpower")) s.Manpower = Math.Max(0, Convert.ToInt32(body["manpower"]));
                if (body.ContainsKey("state_category")) s.StateCategory = Convert.ToString(body["state_category"]).Trim();

                if (body.ContainsKey("cores") && body["cores"] is ArrayList)
                {
                    s.Cores.Clear();
                    foreach (object o in (ArrayList)body["cores"])
                    {
                        string t = Convert.ToString(o).Trim().ToUpperInvariant();
                        if (!string.IsNullOrEmpty(t) && !s.Cores.Contains(t)) s.Cores.Add(t);
                    }
                }
                if (body.ContainsKey("claims") && body["claims"] is ArrayList)
                {
                    s.Claims.Clear();
                    foreach (object o in (ArrayList)body["claims"])
                    {
                        string t = Convert.ToString(o).Trim().ToUpperInvariant();
                        if (!string.IsNullOrEmpty(t) && !s.Claims.Contains(t)) s.Claims.Add(t);
                    }
                }
                if (body.ContainsKey("buildings") && body["buildings"] is Dictionary<string, object>)
                {
                    Dictionary<string, object> b = (Dictionary<string, object>)body["buildings"];
                    foreach (KeyValuePair<string, object> kv in b)
                        s.Buildings[kv.Key] = Math.Max(0, Convert.ToInt32(kv.Value));
                }
                if (body.ContainsKey("resources") && body["resources"] is Dictionary<string, object>)
                {
                    Dictionary<string, object> r = (Dictionary<string, object>)body["resources"];
                    foreach (KeyValuePair<string, object> kv in r)
                        s.Resources[kv.Key] = Math.Max(0, Convert.ToInt32(kv.Value));
                }
                if (body.ContainsKey("victory_points") && body["victory_points"] is ArrayList)
                {
                    s.VictoryPoints.Clear();
                    foreach (object o in (ArrayList)body["victory_points"])
                    {
                        Dictionary<string, object> vp = o as Dictionary<string, object>;
                        if (vp != null && vp.ContainsKey("prov") && vp.ContainsKey("value"))
                        {
                            int vpid = Convert.ToInt32(vp["prov"]);
                            int vval = Convert.ToInt32(vp["value"]);
                            if (vpid > 0 && vval > 0) s.VictoryPoints[vpid] = vval;
                        }
                    }
                }

                _dirtyStates.Add(s.Id);
                RecomputeBorders();
                _revision++;
                return new Dictionary<string, object> { { "ok", true }, { "revision", _revision }, { "pending_count", PendingDraftCount() }, { "state", StateToDict(s) } };
            }
        }

        public Dictionary<string, object> Paint(Dictionary<string, object> body, string modPath)
        {
            lock (_lock)
            {
                if (string.IsNullOrEmpty(modPath)) return new Dictionary<string, object> { { "ok", false }, { "error", "Seleziona prima una Mod." } };
                string brush = body.ContainsKey("brush") ? Convert.ToString(body["brush"]).ToLowerInvariant() : "owner";
                string val = body.ContainsKey("value") ? Convert.ToString(body["value"]).Trim() : "";
                int provId = body.ContainsKey("prov_id") ? Convert.ToInt32(body["prov_id"]) : 0;
                if (provId <= 0 || !_provinces.ContainsKey(provId))
                    return new Dictionary<string, object> { { "ok", false }, { "error", "Provincia non valida." } };

                MapProvInfo p = _provinces[provId];
                if (brush == "owner")
                {
                    if (p.StateId <= 0 || !_states.ContainsKey(p.StateId)) return new Dictionary<string, object> { { "ok", false }, { "error", "Provincia senza stato." } };
                    MapStateInfo s = _states[p.StateId];
                    string tag = val.ToUpperInvariant();
                    s.Owner = tag;
                    s.Controller = tag;
                    _dirtyStates.Add(s.Id);
                }
                else if (brush == "state")
                {
                    int targetId = 0;
                    int.TryParse(val, out targetId);
                    if (targetId <= 0 || !_states.ContainsKey(targetId)) return new Dictionary<string, object> { { "ok", false }, { "error", "Stato destinazione non valido." } };
                    if (p.StateId == targetId) return new Dictionary<string, object> { { "ok", true }, { "revision", _revision }, { "pending_count", PendingDraftCount() } };
                    if (p.StateId > 0 && _states.ContainsKey(p.StateId))
                    {
                        MapStateInfo oldS = _states[p.StateId];
                        oldS.Provinces.Remove(provId);
                        _dirtyStates.Add(oldS.Id);
                    }
                    MapStateInfo newS = _states[targetId];
                    if (!newS.Provinces.Contains(provId)) newS.Provinces.Add(provId);
                    p.StateId = targetId;
                    _dirtyStates.Add(newS.Id);
                    RecomputeStateCentroids();
                }
                else if (brush == "terrain")
                {
                    p.Terrain = val;
                    _dirtyDefinitions = true;
                }
                else if (brush == "region")
                {
                    int regId = 0;
                    int.TryParse(val, out regId);
                    if (regId <= 0 || !_regions.ContainsKey(regId)) return new Dictionary<string, object> { { "ok", false }, { "error", "Regione non valida." } };
                    if (p.RegionId > 0 && _regions.ContainsKey(p.RegionId))
                    {
                        _regions[p.RegionId].Provinces.Remove(provId);
                        _dirtyRegions.Add(p.RegionId);
                    }
                    _regions[regId].Provinces.Add(provId);
                    p.RegionId = regId;
                    _dirtyRegions.Add(regId);
                }

                RecomputeBorders();
                _revision++;
                return new Dictionary<string, object> { { "ok", true }, { "revision", _revision }, { "pending_count", PendingDraftCount() } };
            }
        }

        public Dictionary<string, object> SaveProvince(Dictionary<string, object> body, string modPath)
        {
            lock (_lock)
            {
                if (string.IsNullOrEmpty(modPath)) return new Dictionary<string, object> { { "ok", false }, { "error", "Seleziona prima una Mod." } };
                int id = body.ContainsKey("id") ? Convert.ToInt32(body["id"]) : 0;
                MapProvInfo p;
                if (!_provinces.TryGetValue(id, out p)) return new Dictionary<string, object> { { "ok", false }, { "error", "Provincia non trovata." } };

                if (body.ContainsKey("type")) p.Type = Convert.ToString(body["type"]).Trim();
                if (body.ContainsKey("coastal")) p.Coastal = Convert.ToBoolean(body["coastal"]);
                if (body.ContainsKey("terrain")) p.Terrain = Convert.ToString(body["terrain"]).Trim();
                if (body.ContainsKey("continent")) p.Continent = Convert.ToInt32(body["continent"]);
                _dirtyDefinitions = true;

                if (body.ContainsKey("state_id"))
                {
                    int newSid = Convert.ToInt32(body["state_id"]);
                    if (newSid > 0 && newSid != p.StateId && _states.ContainsKey(newSid))
                    {
                        if (p.StateId > 0 && _states.ContainsKey(p.StateId))
                        {
                            _states[p.StateId].Provinces.Remove(id);
                            _dirtyStates.Add(p.StateId);
                        }
                        if (!_states[newSid].Provinces.Contains(id)) _states[newSid].Provinces.Add(id);
                        p.StateId = newSid;
                        _dirtyStates.Add(newSid);
                        RecomputeStateCentroids();
                    }
                }
                if (body.ContainsKey("region_id"))
                {
                    int newRid = Convert.ToInt32(body["region_id"]);
                    if (newRid > 0 && newRid != p.RegionId && _regions.ContainsKey(newRid))
                    {
                        if (p.RegionId > 0 && _regions.ContainsKey(p.RegionId))
                        {
                            _regions[p.RegionId].Provinces.Remove(id);
                            _dirtyRegions.Add(p.RegionId);
                        }
                        if (!_regions[newRid].Provinces.Contains(id)) _regions[newRid].Provinces.Add(id);
                        p.RegionId = newRid;
                        _dirtyRegions.Add(newRid);
                    }
                }

                RecomputeBorders();
                _revision++;
                return new Dictionary<string, object> { { "ok", true }, { "revision", _revision }, { "pending_count", PendingDraftCount() } };
            }
        }

        public Dictionary<string, object> CreateState(Dictionary<string, object> body, string modPath)
        {
            lock (_lock)
            {
                if (string.IsNullOrEmpty(modPath)) return new Dictionary<string, object> { { "ok", false }, { "error", "Seleziona prima una Mod." } };
                int provId = body.ContainsKey("prov_id") ? Convert.ToInt32(body["prov_id"]) : 0;
                if (provId <= 0 || !_provinces.ContainsKey(provId))
                    return new Dictionary<string, object> { { "ok", false }, { "error", "Seleziona una provincia valida." } };

                int nextId = 1;
                foreach (int k in _states.Keys) if (k >= nextId) nextId = k + 1;

                string name = body.ContainsKey("name") && !string.IsNullOrWhiteSpace(Convert.ToString(body["name"]))
                    ? Convert.ToString(body["name"]).Trim()
                    : ("STATE_" + nextId);
                string owner = body.ContainsKey("owner") ? Convert.ToString(body["owner"]).Trim().ToUpperInvariant() : "";

                MapProvInfo p = _provinces[provId];
                if (p.StateId > 0 && _states.ContainsKey(p.StateId))
                {
                    MapStateInfo oldS = _states[p.StateId];
                    if (string.IsNullOrEmpty(owner)) owner = oldS.Owner;
                    oldS.Provinces.Remove(provId);
                    _dirtyStates.Add(oldS.Id);
                }

                MapStateInfo ns = new MapStateInfo();
                ns.Id = nextId;
                ns.Name = name;
                ns.LocName = name;
                ns.Owner = owner;
                ns.Controller = owner;
                ns.Manpower = 100000;
                ns.StateCategory = "rural";
                ns.RelPath = "history/states/" + nextId + "-NewState.txt";
                ns.Provinces.Add(provId);
                if (!string.IsNullOrEmpty(owner)) ns.Cores.Add(owner);
                _states[nextId] = ns;
                p.StateId = nextId;

                _dirtyStates.Add(ns.Id);
                RecomputeStateCentroids();
                RecomputeBorders();
                _revision++;
                return new Dictionary<string, object> { { "ok", true }, { "revision", _revision }, { "pending_count", PendingDraftCount() }, { "state", StateToDict(ns) } };
            }
        }

        public Dictionary<string, object> LoadScenario(string modPath, string vanillaPath)
        {
            string startDate = "1936.1.1.12";
            string endDate = "1949.1.1.1";
            double ppGain = 2.0;
            double wargoalPp = 0.2;
            int maxFaction = 0;
            double tensionJoin = 0.5;

            string[] defCandidates = new string[] {
                string.IsNullOrEmpty(modPath) ? "" : Path.Combine(modPath, "common", "defines", "00_pax_ferrea_scenario.lua"),
                string.IsNullOrEmpty(vanillaPath) ? "" : Path.Combine(vanillaPath, "common", "defines", "00_defines.lua")
            };
            for (int i = 0; i < defCandidates.Length; i++)
            {
                if (string.IsNullOrEmpty(defCandidates[i]) || !File.Exists(defCandidates[i])) continue;
                try
                {
                    string txt = File.ReadAllText(defCandidates[i], Encoding.UTF8);
                    Match ms = Regex.Match(txt, @"START_DATE\s*=\s*""([^""]+)""");
                    if (ms.Success) startDate = ms.Groups[1].Value;
                    Match me = Regex.Match(txt, @"END_DATE\s*=\s*""([^""]+)""");
                    if (me.Success) endDate = me.Groups[1].Value;
                    Match mp = Regex.Match(txt, @"BASE_POLITICAL_POWER_INCREASE\s*=\s*([0-9.]+)");
                    if (mp.Success) double.TryParse(mp.Groups[1].Value, NumberStyles.Any, CultureInfo.InvariantCulture, out ppGain);
                    Match mw = Regex.Match(txt, @"BASE_GENERATE_WARGOAL_DAILY_PP\s*=\s*([0-9.]+)");
                    if (mw.Success) double.TryParse(mw.Groups[1].Value, NumberStyles.Any, CultureInfo.InvariantCulture, out wargoalPp);
                    Match mt = Regex.Match(txt, @"TENSION_JOIN_FACTION\s*=\s*([0-9.]+)");
                    if (mt.Success) double.TryParse(mt.Groups[1].Value, NumberStyles.Any, CultureInfo.InvariantCulture, out tensionJoin);
                    if (i == 0) break;
                }
                catch { }
            }

            string bmName = "THE_GATHERING_STORM_NAME";
            string bmDesc = "THE_GATHERING_STORM_DESC";
            string bmDefault = "GER";
            List<string> majors = new List<string>();
            string[] roots = new string[] { modPath, vanillaPath };
            for (int r = 0; r < roots.Length; r++)
            {
                if (string.IsNullOrEmpty(roots[r])) continue;
                string bmDir = Path.Combine(roots[r], "common", "bookmarks");
                if (!Directory.Exists(bmDir)) continue;
                string[] files;
                try { files = Directory.GetFiles(bmDir, "*.txt"); } catch { continue; }
                if (files.Length == 0) continue;
                Array.Sort(files, StringComparer.OrdinalIgnoreCase);
                try
                {
                    PdxNode root = PdxParser.Parse(File.ReadAllText(files[0], Encoding.UTF8));
                    PdxNode bms = root.GetChild("bookmarks");
                    PdxNode bm = bms != null ? bms.GetChild("bookmark") : null;
                    if (bm != null && bm.IsBlock)
                    {
                        bmName = bm.GetString("name", bmName);
                        bmDesc = bm.GetString("desc", bmDesc);
                        bmDefault = bm.GetString("default_country", bmDefault);
                        string bd = bm.GetString("date", "");
                        if (!string.IsNullOrEmpty(bd)) startDate = bd;
                        PdxNode cs = bm.GetChild("countries");
                        if (cs != null && cs.Children != null)
                        {
                            for (int j = 0; j < cs.Children.Count; j++)
                            {
                                PdxNode c = cs.Children[j];
                                if (c.IsBlock && !string.IsNullOrEmpty(c.Key) && c.Key.Length <= 4 && !c.Key.Equals("---", StringComparison.OrdinalIgnoreCase))
                                    majors.Add(c.Key.ToUpperInvariant());
                            }
                        }
                        break;
                    }
                }
                catch { }
            }

            return new Dictionary<string, object>
            {
                { "ok", true },
                { "start_date", startDate },
                { "end_date", endDate },
                { "pp_gain", ppGain },
                { "wargoal_pp", wargoalPp },
                { "max_faction", maxFaction },
                { "tension_join", tensionJoin },
                { "bookmark_name", bmName },
                { "bookmark_desc", bmDesc },
                { "default_country", bmDefault },
                { "majors", majors }
            };
        }

        public Dictionary<string, object> SaveScenario(Dictionary<string, object> body, string modPath)
        {
            if (string.IsNullOrEmpty(modPath))
                return new Dictionary<string, object> { { "ok", false }, { "error", "Seleziona prima una Mod." } };

            string startDate = body.ContainsKey("start_date") ? Convert.ToString(body["start_date"]).Trim() : "1936.1.1.12";
            string endDate = body.ContainsKey("end_date") ? Convert.ToString(body["end_date"]).Trim() : "1949.1.1.1";
            double ppGain = body.ContainsKey("pp_gain") ? Convert.ToDouble(body["pp_gain"], CultureInfo.InvariantCulture) : 2.0;
            double wargoalPp = body.ContainsKey("wargoal_pp") ? Convert.ToDouble(body["wargoal_pp"], CultureInfo.InvariantCulture) : 0.2;
            double tensionJoin = body.ContainsKey("tension_join") ? Convert.ToDouble(body["tension_join"], CultureInfo.InvariantCulture) : 0.5;
            string bmTitle = body.ContainsKey("bookmark_title") ? Convert.ToString(body["bookmark_title"]).Trim() : "New Scenario";
            string bmDesc = body.ContainsKey("bookmark_desc") ? Convert.ToString(body["bookmark_desc"]).Trim() : "Custom start date scenario.";
            string defTag = body.ContainsKey("default_country") ? Convert.ToString(body["default_country"]).Trim().ToUpperInvariant() : "GER";

            List<string> majors = new List<string>();
            if (body.ContainsKey("majors") && body["majors"] is ArrayList)
            {
                foreach (object o in (ArrayList)body["majors"])
                {
                    string t = Convert.ToString(o).Trim().ToUpperInvariant();
                    if (!string.IsNullOrEmpty(t) && !majors.Contains(t)) majors.Add(t);
                }
            }
            if (majors.Count == 0) majors.Add(defTag);

            StringBuilder lua = new StringBuilder();
            lua.Append("NDefines.NGame.START_DATE = \"").Append(startDate).Append("\"\n");
            lua.Append("NDefines.NGame.END_DATE = \"").Append(endDate).Append("\"\n");
            lua.Append("NDefines.NCountry.BASE_POLITICAL_POWER_INCREASE = ").Append(ppGain.ToString("0.00", CultureInfo.InvariantCulture)).Append("\n");
            lua.Append("NDefines.NDiplomacy.BASE_GENERATE_WARGOAL_DAILY_PP = ").Append(wargoalPp.ToString("0.00", CultureInfo.InvariantCulture)).Append("\n");
            lua.Append("NDefines.NDiplomacy.TENSION_JOIN_FACTION = ").Append(tensionJoin.ToString("0.00", CultureInfo.InvariantCulture)).Append("\n");
            PdxParser.WriteUtf8NoBom(Path.Combine(modPath, "common", "defines", "00_pax_ferrea_scenario.lua"), lua.ToString());

            StringBuilder bm = new StringBuilder();
            bm.Append("bookmarks = {\n\tbookmark = {\n");
            bm.Append("\t\tname = \"PAX_FERREA_SCENARIO_NAME\"\n");
            bm.Append("\t\tdesc = \"PAX_FERREA_SCENARIO_DESC\"\n");
            bm.Append("\t\tdate = ").Append(startDate).Append("\n");
            bm.Append("\t\tpicture = \"GFX_select_date_1936\"\n");
            bm.Append("\t\tdefault_country = \"").Append(defTag).Append("\"\n");
            bm.Append("\t\tdefault = yes\n");
            bm.Append("\t\tcountries = {\n");
            for (int i = 0; i < majors.Count && i < 7; i++)
            {
                bm.Append("\t\t\t").Append(majors[i]).Append(" = {\n\t\t\t\thistory = \"OTHER_GATHERING_STORM_DESC\"\n\t\t\t\tideology = neutrality\n\t\t\t}\n");
            }
            bm.Append("\t\t}\n\t}\n}\n");
            PdxParser.WriteUtf8NoBom(Path.Combine(modPath, "common", "bookmarks", "00_pax_ferrea_bookmark.txt"), bm.ToString());

            string yml = "l_english:\n PAX_FERREA_SCENARIO_NAME:0 \"" + bmTitle.Replace("\"", "\\\"") + "\"\n PAX_FERREA_SCENARIO_DESC:0 \"" + bmDesc.Replace("\"", "\\\"") + "\"\n";
            PdxParser.WriteUtf8Bom(Path.Combine(modPath, "localisation", "english", "pax_ferrea_scenario_l_english.yml"), yml);

            return new Dictionary<string, object> { { "ok", true }, { "start_date", startDate }, { "end_date", endDate } };
        }
    }
}
