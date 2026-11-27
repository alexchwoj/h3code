#pragma once

#include <react/renderer/components/H3SourceTextSpec/EventEmitters.h>
#include <react/renderer/components/H3SourceTextSpec/Props.h>
#include <react/renderer/components/H3SourceTextSpec/States.h>
#include <react/renderer/components/view/ConcreteViewShadowNode.h>

namespace facebook::react {
extern const char H3SourceTextRunComponentName[];

using H3SourceTextRunShadowNode =
    ConcreteViewShadowNode<H3SourceTextRunComponentName, H3SourceTextRunProps,
                           H3SourceTextRunEventEmitter, H3SourceTextRunState>;
} // namespace facebook::react
