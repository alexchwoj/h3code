#import "H3SourceTextRun.h"
#import <React/RCTFabricComponentsPlugins.h>
#import "H3SourceTextRunComponentDescriptor.h"
#import <react/renderer/components/H3SourceTextSpec/Props.h>
#import <react/renderer/components/H3SourceTextSpec/RCTComponentViewHelpers.h>

using namespace facebook::react;

@interface H3SourceTextRun () <RCTH3SourceTextRunViewProtocol>

@end

@implementation H3SourceTextRun {
  NSString *_text;
}

+ (ComponentDescriptorProvider)componentDescriptorProvider {
  return concreteComponentDescriptorProvider<
      H3SourceTextRunComponentDescriptor>();
}

- (instancetype)initWithFrame:(CGRect)frame {
  if (self = [super initWithFrame:frame]) {
    static const auto defaultProps =
        std::make_shared<const H3SourceTextRunProps>();
    _props = defaultProps;
  }
  return self;
}

- (void)updateProps:(Props::Shared const &)props
           oldProps:(Props::Shared const &)oldProps {
  const auto &oldViewProps =
      *std::static_pointer_cast<H3SourceTextRunProps const>(_props);
  const auto &newViewProps =
      *std::static_pointer_cast<H3SourceTextRunProps const>(props);

  if (newViewProps.text != oldViewProps.text) {
    NSString *text = [NSString stringWithUTF8String:newViewProps.text.c_str()];
    _text = text;
  }

  [super updateProps:props oldProps:oldProps];
}

+ (BOOL)shouldBeRecycled {
  return NO;
}

Class<RCTComponentViewProtocol> H3SourceTextRunCls(void) {
  return H3SourceTextRun.class;
}

@end
