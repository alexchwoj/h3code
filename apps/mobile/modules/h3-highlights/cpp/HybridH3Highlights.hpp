#pragma once

#include "HybridH3HighlightsSpec.hpp"

namespace margelo::nitro::h3highlights {

class HybridH3Highlights : public HybridH3HighlightsSpec {
public:
  HybridH3Highlights() : HybridObject(TAG) {}

  std::optional<std::shared_ptr<ArrayBuffer>> tokenize(SourceText source,
                                                       double language) override;
};

} // namespace margelo::nitro::h3highlights
