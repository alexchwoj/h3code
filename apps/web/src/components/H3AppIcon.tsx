// The production icon, as GitHub shows the H3 Code app, whatever this build's channel.
import appIconUrl from "../../../../assets/prod/h3-black-web-apple-touch-180.png";

export function H3AppIcon(props: { readonly className?: string }) {
  return <img src={appIconUrl} alt="" className={props.className} />;
}
