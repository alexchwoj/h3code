import type { ColorValue } from "react-native";
import Svg, { Path } from "react-native-svg";
import { withUniwind } from "uniwind";

const ThemedPath = withUniwind(Path);

export function H3Wordmark(props: {
  readonly height: number;
  readonly color?: ColorValue;
  readonly colorClassName?: string;
}) {
  const aspectRatio = 1074 / 714;
  return (
    <Svg
      accessibilityLabel="H3"
      height={props.height}
      width={props.height * aspectRatio}
      viewBox="0 0 1074 714"
    >
      <ThemedPath
        d="M126 700L0 700L0 0L126 0L126 265L144 265Q152 249 169 233Q186 217 214.5 206.5Q243 196 287 196L287 196Q345 196 388.5 222.5Q432 249 456 295.5Q480 342 480 404L480 404L480 700L354 700L354 414Q354 358 326.5 330Q299 302 248 302L248 302Q190 302 158 340.5Q126 379 126 448L126 448L126 700ZM810 714L810 714Q731 714 670 686Q609 658 574.5 605.5Q540 553 540 481L540 481L540 463L668 463L668 477Q668 533 707 566.5Q746 600 810 600L810 600Q875 600 910.5 569Q946 538 946 491L946 491L946 481Q946 449 930 429Q914 409 887 399.5Q860 390 826 390L826 390L686 390L686 250L912 130L912 114L558 114L558 0L1054 0L1054 170L843 282L843 298L880 298Q927 298 971.5 317Q1016 336 1045 375.5Q1074 415 1074 478L1074 478L1074 490Q1074 558 1041 608.5Q1008 659 948.5 686.5Q889 714 810 714Z"
        color={props.color}
        colorClassName={props.colorClassName}
        fill="currentColor"
      />
    </Svg>
  );
}
