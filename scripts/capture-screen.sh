# Shared by the Swift and Android capture scripts. The comparison gallery uses
# separate filenames for Wallet and Assistant, including copies of two tabs.
command -v cwebp >/dev/null || { echo "Install cwebp for screenshots (brew install webp)" >&2; exit 1; }

capture_screen() {
  screen=$1
  target="$output/screen$1.webp"
  slide=1
  stops=false
  cards=false
  agent=home
  advisor=home
  payment=false
  wallet=
  case $1 in
    3) slide=4 ;;
    48|49|50) screen=3; slide=$(($1 - 47)) ;;
    51|52|53|54)
      screen=41
      case $1 in
        51) screen=26; suffix= ;;
        52) wallet=confirm; suffix=-confirm ;;
        53) wallet=saved; suffix=-saved ;;
        54) wallet=manage; suffix=-management ;;
      esac
      target="docs/previews/wallet/$wallet_name$suffix.webp"
      ;;
    55|56|57|58|66|67)
      screen=6
      case $1 in
        56) agent=start ;;
        57) agent=voice ;;
        58) agent=chat ;;
        66) agent=bus ;;
        67) agent=booking ;;
      esac
      target="docs/previews/ask-alumni/$agent_prefix$agent.webp"
      ;;
    59) screen=13; stops=true ;;
    60) screen=35; cards=true ;;
    62) screen=61; advisor=picker ;;
    63) screen=61; advisor=route ;;
    64) screen=61; advisor=place ;;
    65) screen=36; payment=true ;;
  esac
}
