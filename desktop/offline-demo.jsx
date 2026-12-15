import "./src/assets/fonts/typography.css";
import {createRoot} from "react-dom/client";
import {useState} from "react";
import Demo from "./src/pages/Demo";
function OfflineDemo(){
  const [dark,setDark]=useState(false);
  return <Demo offline isDark={dark} onToggleTheme={()=>setDark(!dark)} />;
}
createRoot(document.getElementById("demo")).render(<OfflineDemo/>);
