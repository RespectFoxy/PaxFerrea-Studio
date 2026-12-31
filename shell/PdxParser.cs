using System;
using System.Collections.Generic;
using System.IO;
using System.Text;

namespace PaxFerreaStudio
{
    public class PdxNode
    {
        public string Key;
        public string Op;
        public string Value;
        public List<PdxNode> Children;

        public bool IsBlock
        {
            get { return Children != null; }
        }

        public PdxNode()
        {
            Key = "";
            Op = "=";
            Value = null;
            Children = null;
        }

        public PdxNode GetChild(string key)
        {
            if (Children == null) return null;
            for (int i = 0; i < Children.Count; i++)
            {
                if (string.Equals(Children[i].Key, key, StringComparison.OrdinalIgnoreCase))
                    return Children[i];
            }
            return null;
        }

        public List<PdxNode> GetChildren(string key)
        {
            List<PdxNode> res = new List<PdxNode>();
            if (Children == null) return res;
            for (int i = 0; i < Children.Count; i++)
            {
                if (string.Equals(Children[i].Key, key, StringComparison.OrdinalIgnoreCase))
                    res.Add(Children[i]);
            }
            return res;
        }

        public string GetString(string key, string fallback)
        {
            PdxNode n = GetChild(key);
            if (n == null || n.IsBlock || n.Value == null) return fallback;
            return n.Value;
        }

        public int GetInt(string key, int fallback)
        {
            string s = GetString(key, null);
            int v;
            if (s != null && int.TryParse(s, out v)) return v;
            return fallback;
        }

        public double GetDouble(string key, double fallback)
        {
            string s = GetString(key, null);
            double v;
            if (s != null && double.TryParse(s, System.Globalization.NumberStyles.Any, System.Globalization.CultureInfo.InvariantCulture, out v))
                return v;
            return fallback;
        }
    }

    public static class PdxParser
    {
        public static List<string> Tokenize(string text)
        {
            List<string> tokens = new List<string>();
            if (string.IsNullOrEmpty(text)) return tokens;
            int n = text.Length;
            int i = 0;
            while (i < n)
            {
                char c = text[i];
                if (c == '\uFEFF' || c == ' ' || c == '\t' || c == '\r' || c == '\n')
                {
                    i++;
                    continue;
                }
                if (c == '#')
                {
                    while (i < n && text[i] != '\n') i++;
                    continue;
                }
                if (c == '{' || c == '}' || c == '=' || c == '<' || c == '>')
                {
                    if ((c == '<' || c == '>') && i + 1 < n && text[i + 1] == '=')
                    {
                        tokens.Add(text.Substring(i, 2));
                        i += 2;
                    }
                    else
                    {
                        tokens.Add(c.ToString());
                        i++;
                    }
                    continue;
                }
                if (c == '"')
                {
                    StringBuilder sb = new StringBuilder();
                    i++;
                    while (i < n && text[i] != '"')
                    {
                        if (text[i] == '\\' && i + 1 < n)
                        {
                            sb.Append(text[i + 1]);
                            i += 2;
                        }
                        else
                        {
                            sb.Append(text[i]);
                            i++;
                        }
                    }
                    if (i < n) i++;
                    tokens.Add("\"" + sb.ToString() + "\"");
                    continue;
                }
                int start = i;
                while (i < n)
                {
                    char ch = text[i];
                    if (ch == ' ' || ch == '\t' || ch == '\r' || ch == '\n' ||
                        ch == '{' || ch == '}' || ch == '=' || ch == '#' ||
                        ch == '<' || ch == '>' || ch == '"')
                        break;
                    i++;
                }
                if (i > start)
                {
                    tokens.Add(text.Substring(start, i - start));
                }
                else
                {
                    i++;
                }
            }
            return tokens;
        }

        private static string Unquote(string tok)
        {
            if (tok.Length >= 2 && tok[0] == '"' && tok[tok.Length - 1] == '"')
                return tok.Substring(1, tok.Length - 2);
            return tok;
        }

        public static PdxNode Parse(string text)
        {
            List<string> tokens = Tokenize(text);
            int idx = 0;
            PdxNode root = new PdxNode();
            root.Key = "__root__";
            root.Children = ParseBlock(tokens, ref idx, false);
            return root;
        }

        private static List<PdxNode> ParseBlock(List<string> tokens, ref int idx, bool expectCloseBrace)
        {
            List<PdxNode> items = new List<PdxNode>();
            while (idx < tokens.Count)
            {
                string tok = tokens[idx];
                if (tok == "}")
                {
                    if (expectCloseBrace) idx++;
                    return items;
                }
                if (tok == "{")
                {
                    idx++;
                    PdxNode anon = new PdxNode();
                    anon.Key = "";
                    anon.Children = ParseBlock(tokens, ref idx, true);
                    items.Add(anon);
                    continue;
                }
                if (idx + 1 < tokens.Count && (tokens[idx + 1] == "=" || tokens[idx + 1] == "<" || tokens[idx + 1] == ">" || tokens[idx + 1] == "<=" || tokens[idx + 1] == ">="))
                {
                    PdxNode node = new PdxNode();
                    node.Key = Unquote(tok);
                    node.Op = tokens[idx + 1];
                    idx += 2;
                    if (idx < tokens.Count && tokens[idx] == "{")
                    {
                        idx++;
                        node.Children = ParseBlock(tokens, ref idx, true);
                    }
                    else if (idx < tokens.Count)
                    {
                        node.Value = Unquote(tokens[idx]);
                        idx++;
                    }
                    items.Add(node);
                    continue;
                }
                PdxNode leaf = new PdxNode();
                leaf.Key = "";
                leaf.Value = Unquote(tok);
                items.Add(leaf);
                idx++;
            }
            return items;
        }

        public static bool CheckBraceBalance(string text, out int balance, out int firstMismatchLine)
        {
            balance = 0;
            firstMismatchLine = -1;
            int line = 1;
            bool inStr = false;
            bool inComment = false;
            for (int i = 0; i < text.Length; i++)
            {
                char c = text[i];
                if (c == '\n')
                {
                    line++;
                    inComment = false;
                    continue;
                }
                if (inComment) continue;
                if (c == '#' && !inStr)
                {
                    inComment = true;
                    continue;
                }
                if (c == '"' && (i == 0 || text[i - 1] != '\\'))
                {
                    inStr = !inStr;
                    continue;
                }
                if (inStr) continue;
                if (c == '{') balance++;
                else if (c == '}')
                {
                    balance--;
                    if (balance < 0 && firstMismatchLine == -1) firstMismatchLine = line;
                }
            }
            if (balance != 0 && firstMismatchLine == -1) firstMismatchLine = line;
            return balance == 0;
        }

        public static List<Dictionary<string, object>> ParseSprites(string text, string sourceFile)
        {
            List<Dictionary<string, object>> list = new List<Dictionary<string, object>>();
            PdxNode root = Parse(text);
            List<PdxNode> spriteTypesNodes = root.GetChildren("spriteTypes");
            for (int i = 0; i < spriteTypesNodes.Count; i++)
            {
                PdxNode st = spriteTypesNodes[i];
                if (st.Children == null) continue;
                for (int j = 0; j < st.Children.Count; j++)
                {
                    PdxNode sp = st.Children[j];
                    if (!sp.IsBlock) continue;
                    string typeName = sp.Key;
                    if (!typeName.Equals("spriteType", StringComparison.OrdinalIgnoreCase) &&
                        !typeName.Equals("corneredTileSpriteType", StringComparison.OrdinalIgnoreCase) &&
                        !typeName.Equals("progressbartype", StringComparison.OrdinalIgnoreCase) &&
                        !typeName.Equals("frameAnimatedSpriteType", StringComparison.OrdinalIgnoreCase))
                        continue;

                    string name = sp.GetString("name", "");
                    string tex = sp.GetString("texturefile", "");
                    if (string.IsNullOrEmpty(tex)) tex = sp.GetString("textureFile1", "");
                    int frames = sp.GetInt("noOfFrames", 1);
                    if (frames < 1) frames = 1;
                    if (!string.IsNullOrEmpty(name))
                    {
                        Dictionary<string, object> d = new Dictionary<string, object>();
                        d["name"] = name;
                        d["type"] = typeName;
                        d["texturefile"] = tex.Replace('\\', '/');
                        d["noOfFrames"] = frames;
                        d["effectFile"] = sp.GetString("effectFile", "");
                        d["source"] = sourceFile;
                        list.Add(d);
                    }
                }
            }
            return list;
        }

        public static List<Dictionary<string, object>> ParseFocusTrees(string text, string sourceFile)
        {
            List<Dictionary<string, object>> trees = new List<Dictionary<string, object>>();
            PdxNode root = Parse(text);
            List<PdxNode> ftNodes = root.GetChildren("focus_tree");
            for (int i = 0; i < ftNodes.Count; i++)
            {
                PdxNode ft = ftNodes[i];
                Dictionary<string, object> tree = new Dictionary<string, object>();
                tree["id"] = ft.GetString("id", "focus_tree_" + i);
                tree["source"] = sourceFile;
                List<Dictionary<string, object>> focuses = new List<Dictionary<string, object>>();
                List<PdxNode> fNodes = ft.GetChildren("focus");
                for (int j = 0; j < fNodes.Count; j++)
                {
                    PdxNode fn = fNodes[j];
                    Dictionary<string, object> f = new Dictionary<string, object>();
                    f["id"] = fn.GetString("id", "focus_" + j);
                    f["icon"] = fn.GetString("icon", "GFX_goal_generic_construct_civ_factory");
                    int rx = fn.GetInt("x", 0);
                    int ry = fn.GetInt("y", 0);
                    f["raw_x"] = rx;
                    f["raw_y"] = ry;
                    f["x"] = rx;
                    f["y"] = ry;
                    f["cost"] = fn.GetDouble("cost", 10.0);
                    f["relative_position_id"] = fn.GetString("relative_position_id", "");

                    List<List<string>> prereqs = new List<List<string>>();
                    List<PdxNode> pNodes = fn.GetChildren("prerequisite");
                    for (int p = 0; p < pNodes.Count; p++)
                    {
                        List<string> group = new List<string>();
                        List<PdxNode> refNodes = pNodes[p].GetChildren("focus");
                        for (int r = 0; r < refNodes.Count; r++)
                        {
                            if (!string.IsNullOrEmpty(refNodes[r].Value))
                                group.Add(refNodes[r].Value);
                        }
                        if (group.Count > 0) prereqs.Add(group);
                    }
                    f["prerequisites"] = prereqs;

                    List<string> excl = new List<string>();
                    List<PdxNode> eNodes = fn.GetChildren("mutually_exclusive");
                    for (int e = 0; e < eNodes.Count; e++)
                    {
                        List<PdxNode> refNodes = eNodes[e].GetChildren("focus");
                        for (int r = 0; r < refNodes.Count; r++)
                        {
                            if (!string.IsNullOrEmpty(refNodes[r].Value))
                                excl.Add(refNodes[r].Value);
                        }
                    }
                    f["mutually_exclusive"] = excl;
                    f["text"] = fn.GetString("text", "");
                    f["completion_reward"] = fn.GetChild("completion_reward") != null ? SerializeChildren(fn.GetChild("completion_reward").Children, 0) : "";
                    f["available"] = fn.GetChild("available") != null ? SerializeChildren(fn.GetChild("available").Children, 0) : "";
                    f["bypass"] = fn.GetChild("bypass") != null ? SerializeChildren(fn.GetChild("bypass").Children, 0) : "";
                    PdxNode aiNode = fn.GetChild("ai_will_do");
                    f["ai_factor"] = aiNode != null ? aiNode.GetInt("factor", 10) : 10;
                    focuses.Add(f);
                }
                ResolveFocusCoordinates(focuses);
                tree["focuses"] = focuses;
                trees.Add(tree);
            }
            return trees;
        }

        private static void ResolveFocusCoordinates(List<Dictionary<string, object>> focuses)
        {
            Dictionary<string, Dictionary<string, object>> byId = new Dictionary<string, Dictionary<string, object>>(StringComparer.OrdinalIgnoreCase);
            for (int i = 0; i < focuses.Count; i++)
            {
                string id = Convert.ToString(focuses[i]["id"]);
                if (!string.IsNullOrEmpty(id)) byId[id] = focuses[i];
            }
            Dictionary<string, int[]> resolved = new Dictionary<string, int[]>(StringComparer.OrdinalIgnoreCase);
            for (int i = 0; i < focuses.Count; i++)
            {
                int[] xy = ResolveOne(focuses[i], byId, resolved, new HashSet<string>(StringComparer.OrdinalIgnoreCase));
                focuses[i]["x"] = xy[0];
                focuses[i]["y"] = xy[1];
            }
            if (focuses.Count == 0) return;
            int minX = int.MaxValue, minY = int.MaxValue;
            for (int i = 0; i < focuses.Count; i++)
            {
                int x = Convert.ToInt32(focuses[i]["x"]);
                int y = Convert.ToInt32(focuses[i]["y"]);
                if (x < minX) minX = x;
                if (y < minY) minY = y;
            }
            if (minX < 0 || minY < 0)
            {
                int sx = minX < 0 ? -minX : 0;
                int sy = minY < 0 ? -minY : 0;
                for (int i = 0; i < focuses.Count; i++)
                {
                    focuses[i]["x"] = Convert.ToInt32(focuses[i]["x"]) + sx;
                    focuses[i]["y"] = Convert.ToInt32(focuses[i]["y"]) + sy;
                }
            }
        }

        private static int[] ResolveOne(Dictionary<string, object> f, Dictionary<string, Dictionary<string, object>> byId, Dictionary<string, int[]> memo, HashSet<string> visiting)
        {
            string id = Convert.ToString(f["id"]);
            if (memo.ContainsKey(id)) return memo[id];
            int rx = Convert.ToInt32(f["raw_x"]);
            int ry = Convert.ToInt32(f["raw_y"]);
            string rel = Convert.ToString(f["relative_position_id"]);
            if (!string.IsNullOrEmpty(rel) && byId.ContainsKey(rel) && !visiting.Contains(rel))
            {
                visiting.Add(id);
                int[] pxy = ResolveOne(byId[rel], byId, memo, visiting);
                visiting.Remove(id);
                int[] res = new int[] { rx + pxy[0], ry + pxy[1] };
                memo[id] = res;
                return res;
            }
            int[] baseXy = new int[] { rx, ry };
            memo[id] = baseXy;
            return baseXy;
        }

        public static List<Dictionary<string, object>> ParseGuiElements(string text)
        {
            return ParseGuiDocument(text);
        }

        public static List<Dictionary<string, object>> ParseGuiDocument(string text)
        {
            List<Dictionary<string, object>> windows = new List<Dictionary<string, object>>();
            PdxNode root = Parse(text);
            List<PdxNode> guiTypesNodes = root.GetChildren("guiTypes");
            int nextId = 1;
            for (int i = 0; i < guiTypesNodes.Count; i++)
            {
                if (guiTypesNodes[i].Children == null) continue;
                for (int j = 0; j < guiTypesNodes[i].Children.Count; j++)
                {
                    PdxNode ch = guiTypesNodes[i].Children[j];
                    if (ch.IsBlock)
                    {
                        windows.Add(ConvertGuiNode(ch, 0, ref nextId));
                    }
                }
            }
            return windows;
        }

        private static double ParseDim(string raw, out bool isPct)
        {
            isPct = false;
            if (string.IsNullOrEmpty(raw)) return 0;
            string s = raw.Trim();
            if (s.EndsWith("%%"))
            {
                isPct = true;
                s = s.Substring(0, s.Length - 2);
            }
            else if (s.EndsWith("%"))
            {
                isPct = true;
                s = s.Substring(0, s.Length - 1);
            }
            double v = 0;
            double.TryParse(s, System.Globalization.NumberStyles.Any, System.Globalization.CultureInfo.InvariantCulture, out v);
            return v;
        }

        private static Dictionary<string, object> ConvertGuiNode(PdxNode node, int depth, ref int nextId)
        {
            Dictionary<string, object> d = new Dictionary<string, object>();
            d["_id"] = "n_" + (nextId++);
            d["type"] = node.Key;
            d["name"] = node.GetString("name", "");

            Dictionary<string, object> props = new Dictionary<string, object>();
            props["orientation"] = node.GetString("orientation", "UPPER_LEFT");
            props["origo"] = node.GetString("origo", "upper_left");
            props["spriteType"] = node.GetString("spriteType", "");
            props["quadTextureSprite"] = node.GetString("quadTextureSprite", "");
            props["frame"] = node.GetInt("frame", 1);
            props["font"] = node.GetString("font", "");
            props["text"] = node.GetString("text", "");
            props["format"] = node.GetString("format", "left");
            props["maxWidth"] = node.GetInt("maxWidth", 0);
            props["maxHeight"] = node.GetInt("maxHeight", 0);
            string fs = node.GetString("fullScreen", "no");
            props["fullScreen"] = string.Equals(fs, "yes", StringComparison.OrdinalIgnoreCase);

            bool xp = false, yp = false, wp = false, hp = false;
            double px = 0, py = 0;
            PdxNode pos = node.GetChild("position");
            if (pos != null && pos.IsBlock)
            {
                px = ParseDim(pos.GetString("x", "0"), out xp);
                py = ParseDim(pos.GetString("y", "0"), out yp);
            }
            props["x"] = px;
            props["y"] = py;
            if (xp) props["x_pct"] = px;
            if (yp) props["y_pct"] = py;

            double sw = 0, sh = 0;
            PdxNode sz = node.GetChild("size");
            if (sz != null && sz.IsBlock)
            {
                sw = ParseDim(sz.GetString("width", "0"), out wp);
                sh = ParseDim(sz.GetString("height", "0"), out hp);
            }
            if (sw == 0 && props["maxWidth"] is int && (int)props["maxWidth"] > 0) sw = (int)props["maxWidth"];
            if (sh == 0 && props["maxHeight"] is int && (int)props["maxHeight"] > 0) sh = (int)props["maxHeight"];
            props["width"] = sw;
            props["height"] = sh;
            if (wp) props["w_pct"] = sw;
            if (hp) props["h_pct"] = sh;

            d["props"] = props;
            d["x"] = px;
            d["y"] = py;
            d["width"] = sw;
            d["height"] = sh;
            d["orientation"] = props["orientation"];
            d["spriteType"] = !string.IsNullOrEmpty(Convert.ToString(props["spriteType"])) ? props["spriteType"] : props["quadTextureSprite"];
            d["text"] = props["text"];
            d["font"] = props["font"];
            d["format"] = props["format"];

            List<Dictionary<string, object>> children = new List<Dictionary<string, object>>();
            if (depth < 12 && node.Children != null)
            {
                for (int i = 0; i < node.Children.Count; i++)
                {
                    PdxNode ch = node.Children[i];
                    if (!ch.IsBlock) continue;
                    string k = ch.Key.ToLowerInvariant();
                    if (k == "containerwindowtype" || k == "windowtype" || k == "buttontype" ||
                        k == "icontype" || k == "instanttextboxtype" || k == "textboxtype" ||
                        k == "gridboxtype" || k == "editboxtype" || k == "checkboxtype" ||
                        k == "background" || k == "scrollbarType" || k == "scrollbartype")
                    {
                        children.Add(ConvertGuiNode(ch, depth + 1, ref nextId));
                    }
                }
            }
            d["children"] = children;
            return d;
        }

        public static string SerializeGuiDocument(System.Collections.ArrayList windows)
        {
            StringBuilder sb = new StringBuilder();
            sb.Append("guiTypes = {\n");
            if (windows != null)
            {
                for (int i = 0; i < windows.Count; i++)
                {
                    Dictionary<string, object> w = windows[i] as Dictionary<string, object>;
                    if (w != null)
                        SerializeGuiNode(sb, w, 1);
                }
            }
            sb.Append("}\n");
            return sb.ToString();
        }

        private static string GetStr(Dictionary<string, object> d, string k, string fb)
        {
            if (d == null || !d.ContainsKey(k) || d[k] == null) return fb;
            return Convert.ToString(d[k]);
        }

        private static string FmtDim(Dictionary<string, object> props, string valKey, string pctKey)
        {
            if (props.ContainsKey(pctKey) && props[pctKey] != null)
            {
                double pv = Convert.ToDouble(props[pctKey], System.Globalization.CultureInfo.InvariantCulture);
                return pv.ToString("0.##", System.Globalization.CultureInfo.InvariantCulture) + "%%";
            }
            if (props.ContainsKey(valKey) && props[valKey] != null)
            {
                double v = Convert.ToDouble(props[valKey], System.Globalization.CultureInfo.InvariantCulture);
                return Math.Round(v).ToString(System.Globalization.CultureInfo.InvariantCulture);
            }
            return "0";
        }

        private static void SerializeGuiNode(StringBuilder sb, Dictionary<string, object> node, int indent)
        {
            string pad = new string('\t', indent);
            string pad2 = new string('\t', indent + 1);
            string type = GetStr(node, "type", "containerWindowType");
            string name = GetStr(node, "name", "");
            Dictionary<string, object> props = node.ContainsKey("props") ? (node["props"] as Dictionary<string, object>) : new Dictionary<string, object>();
            if (props == null) props = new Dictionary<string, object>();

            sb.Append(pad).Append(type).Append(" = {\n");
            if (!string.IsNullOrEmpty(name))
                sb.Append(pad2).Append("name = \"").Append(name).Append("\"\n");

            sb.Append(pad2).Append("position = { x = ").Append(FmtDim(props, "x", "x_pct"))
              .Append(" y = ").Append(FmtDim(props, "y", "y_pct")).Append(" }\n");

            bool hasSize = (props.ContainsKey("width") && Convert.ToDouble(props["width"]) > 0) ||
                           (props.ContainsKey("height") && Convert.ToDouble(props["height"]) > 0) ||
                           props.ContainsKey("w_pct") || props.ContainsKey("h_pct");
            if (hasSize)
            {
                sb.Append(pad2).Append("size = { width = ").Append(FmtDim(props, "width", "w_pct"))
                  .Append(" height = ").Append(FmtDim(props, "height", "h_pct")).Append(" }\n");
            }

            string orient = GetStr(props, "orientation", "");
            if (!string.IsNullOrEmpty(orient))
                sb.Append(pad2).Append("orientation = ").Append(orient).Append("\n");
            string origo = GetStr(props, "origo", "");
            if (!string.IsNullOrEmpty(origo) && !origo.Equals("upper_left", StringComparison.OrdinalIgnoreCase))
                sb.Append(pad2).Append("origo = ").Append(origo).Append("\n");

            if (props.ContainsKey("fullScreen") && props["fullScreen"] is bool && (bool)props["fullScreen"])
                sb.Append(pad2).Append("fullScreen = yes\n");

            string sp = GetStr(props, "spriteType", "");
            if (!string.IsNullOrEmpty(sp))
                sb.Append(pad2).Append("spriteType = \"").Append(sp).Append("\"\n");
            string qsp = GetStr(props, "quadTextureSprite", "");
            if (!string.IsNullOrEmpty(qsp))
                sb.Append(pad2).Append("quadTextureSprite = \"").Append(qsp).Append("\"\n");
            if (props.ContainsKey("frame") && props["frame"] != null)
            {
                int fr = 1;
                int.TryParse(Convert.ToString(props["frame"]), out fr);
                if (fr > 1) sb.Append(pad2).Append("frame = ").Append(fr).Append("\n");
            }
            string font = GetStr(props, "font", "");
            if (!string.IsNullOrEmpty(font))
                sb.Append(pad2).Append("font = \"").Append(font).Append("\"\n");
            string txt = GetStr(props, "text", "");
            if (!string.IsNullOrEmpty(txt))
                sb.Append(pad2).Append("text = \"").Append(txt).Append("\"\n");
            string fmt = GetStr(props, "format", "");
            if (!string.IsNullOrEmpty(fmt) && !fmt.Equals("left", StringComparison.OrdinalIgnoreCase))
                sb.Append(pad2).Append("format = ").Append(fmt).Append("\n");
            if (props.ContainsKey("maxWidth") && props["maxWidth"] != null && Convert.ToInt32(props["maxWidth"]) > 0)
                sb.Append(pad2).Append("maxWidth = ").Append(Convert.ToInt32(props["maxWidth"])).Append("\n");
            if (props.ContainsKey("maxHeight") && props["maxHeight"] != null && Convert.ToInt32(props["maxHeight"]) > 0)
                sb.Append(pad2).Append("maxHeight = ").Append(Convert.ToInt32(props["maxHeight"])).Append("\n");

            if (node.ContainsKey("children") && node["children"] is System.Collections.ArrayList)
            {
                System.Collections.ArrayList chs = (System.Collections.ArrayList)node["children"];
                for (int i = 0; i < chs.Count; i++)
                {
                    Dictionary<string, object> ch = chs[i] as Dictionary<string, object>;
                    if (ch != null) SerializeGuiNode(sb, ch, indent + 1);
                }
            }
            sb.Append(pad).Append("}\n");
        }

        public static Dictionary<string, string> LoadLocalisationMap(string modPath, string vanillaPath)
        {
            Dictionary<string, string> map = new Dictionary<string, string>(StringComparer.OrdinalIgnoreCase);
            string[] roots = new string[] { vanillaPath, modPath };
            for (int r = 0; r < roots.Length; r++)
            {
                if (string.IsNullOrEmpty(roots[r])) continue;
                string locRoot = Path.Combine(roots[r], "localisation");
                if (!Directory.Exists(locRoot)) continue;

                List<string> orderedFiles = new List<string>();
                try
                {
                    string[] top = Directory.GetFiles(locRoot, "*_l_english.yml", SearchOption.TopDirectoryOnly);
                    Array.Sort(top, StringComparer.OrdinalIgnoreCase);
                    orderedFiles.AddRange(top);
                }
                catch { }

                string locDir = Path.Combine(locRoot, "english");
                if (Directory.Exists(locDir))
                {
                    try
                    {
                        string[] allEng = Directory.GetFiles(locDir, "*.yml", SearchOption.AllDirectories);
                        List<string> normal = new List<string>();
                        List<string> replace = new List<string>();
                        for (int i = 0; i < allEng.Length; i++)
                        {
                            string p = allEng[i];
                            if (p.IndexOf("\\replace\\", StringComparison.OrdinalIgnoreCase) >= 0 ||
                                p.IndexOf("/replace/", StringComparison.OrdinalIgnoreCase) >= 0)
                                replace.Add(p);
                            else
                                normal.Add(p);
                        }
                        normal.Sort(StringComparer.OrdinalIgnoreCase);
                        replace.Sort(StringComparer.OrdinalIgnoreCase);
                        orderedFiles.AddRange(normal);
                        orderedFiles.AddRange(replace);
                    }
                    catch { }
                }

                for (int i = 0; i < orderedFiles.Count; i++)
                {
                    try
                    {
                        string[] lines = File.ReadAllLines(orderedFiles[i], Encoding.UTF8);
                        for (int j = 0; j < lines.Length; j++)
                        {
                            string line = lines[j].TrimStart('\uFEFF').Trim();
                            if (line.Length == 0 || line.StartsWith("#") || line.StartsWith("l_")) continue;
                            int colon = line.IndexOf(':');
                            int q1 = line.IndexOf('"');
                            if (colon <= 0 || q1 <= colon) continue;
                            int q2 = line.LastIndexOf('"');
                            if (q2 <= q1) continue;
                            string key = line.Substring(0, colon).Trim();
                            string val = line.Substring(q1 + 1, q2 - q1 - 1);
                            if (key.Length > 0) map[key] = val;
                        }
                    }
                    catch { }
                }
            }
            return map;
        }

        public static string SerializeChildren(List<PdxNode> children, int indent)
        {
            if (children == null || children.Count == 0) return "";
            StringBuilder sb = new StringBuilder();
            string pad = new string('\t', indent);
            for (int i = 0; i < children.Count; i++)
            {
                PdxNode n = children[i];
                if (string.IsNullOrEmpty(n.Key) && !n.IsBlock)
                {
                    sb.Append(pad).Append(n.Value).Append("\n");
                }
                else if (n.IsBlock)
                {
                    sb.Append(pad).Append(n.Key).Append(" = {\n");
                    sb.Append(SerializeChildren(n.Children, indent + 1));
                    sb.Append(pad).Append("}\n");
                }
                else
                {
                    sb.Append(pad).Append(n.Key).Append(" ").Append(n.Op).Append(" ").Append(n.Value).Append("\n");
                }
            }
            return sb.ToString();
        }

        public static void WriteUtf8Bom(string path, string content)
        {
            string dir = Path.GetDirectoryName(path);
            if (!string.IsNullOrEmpty(dir) && !Directory.Exists(dir))
                Directory.CreateDirectory(dir);
            File.WriteAllText(path, content, new UTF8Encoding(true));
        }

        public static void WriteUtf8NoBom(string path, string content)
        {
            string dir = Path.GetDirectoryName(path);
            if (!string.IsNullOrEmpty(dir) && !Directory.Exists(dir))
                Directory.CreateDirectory(dir);
            File.WriteAllText(path, content, new UTF8Encoding(false));
        }

        public static bool HasUtf8Bom(string path)
        {
            byte[] buf = new byte[3];
            using (FileStream fs = File.OpenRead(path))
            {
                if (fs.Read(buf, 0, 3) < 3) return false;
            }
            return buf[0] == 0xEF && buf[1] == 0xBB && buf[2] == 0xBF;
        }
    }
}
