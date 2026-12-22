// ============================================================================
// UseAnimations icons (https://useanimations.com), ALL in one place.
// To change an icon: replace the import below with another file from
//   node_modules/react-useanimations/lib/   (e.g. import bell from "react-useanimations/lib/notification")
// then keep the same key (left side of ANIMS). No page needs to change.
// The theme (dark/light) toggle is NOT here, it keeps its own sun/moon icon.
// ============================================================================
import activity from "react-useanimations/lib/activity";
import checkCircle from "react-useanimations/lib/checkCircle";
import checkmark from "react-useanimations/lib/checkmark";
import chevronLeft from "react-useanimations/lib/chevronLeft";
import chevronRight from "react-useanimations/lib/chevronRight";
import creditCard from "react-useanimations/lib/creditCard";
import fileText from "react-useanimations/lib/fileText";
import heart from "react-useanimations/lib/heart";
import lock from "react-useanimations/lib/lock";
import mapPin from "react-useanimations/lib/mapPin";
import menu2 from "react-useanimations/lib/menu2";
import messageCircle from "react-useanimations/lib/messageCircle";
import packageIcon from "react-useanimations/lib/package";
import playPause from "react-useanimations/lib/playPause";
import star from "react-useanimations/lib/star";
import users from "react-useanimations/lib/users";
import volume from "react-useanimations/lib/volume";
import visibility from "react-useanimations/lib/visibility3";
import logOut from "react-useanimations/lib/logOut";
import searchToX from "react-useanimations/lib/searchToX";
import xSquare from "react-useanimations/lib/xSquare";
// Fallback icons for the skill categories (shown only until a Lordicon file is added, see config/catIcons.js)
import penTool from "react-useanimations/lib/penTool";
import code from "react-useanimations/lib/code";
import tool from "react-useanimations/lib/tool";
import droplet from "react-useanimations/lib/droplet";
import camera from "react-useanimations/lib/camera";
import award from "react-useanimations/lib/award";
import zap from "react-useanimations/lib/zap";
import gift from "react-useanimations/lib/gift";
import coffee from "react-useanimations/lib/coffee";
import star2 from "react-useanimations/lib/star";
import trendingUp from "react-useanimations/lib/trendingUp";

export const ANIMS = {
  // UI
  chat: messageCircle, pin: mapPin, group: users, file: fileText, lock, card: creditCard, box: packageIcon, done: checkCircle, tick: checkmark,
  star, heart, close: xSquare, eye: visibility, logout: logOut, search: searchToX, menu: menu2, playPause, volume, prev: chevronLeft, next: chevronRight, pulse: activity,
  // skill categories (fallbacks)
  "cat-design": penTool, "cat-dev": code, "cat-wood": tool, "cat-plumb": droplet, "cat-photo": camera, "cat-law": award, "cat-fit": zap, "cat-event": gift, "cat-cake": coffee,
  "cat-social": trendingUp, "cat-other": star2,
};
