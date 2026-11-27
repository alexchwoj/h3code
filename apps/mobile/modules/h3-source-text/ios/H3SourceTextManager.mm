#import <React/RCTUIManager.h>
#import <React/RCTViewManager.h>

@interface H3SourceTextManager : RCTViewManager
@end

@implementation H3SourceTextManager

RCT_EXPORT_MODULE(H3SourceText)

- (UIView *)view {
  return [[UIView alloc] init];
}

@end

@interface H3SourceTextRunManager : RCTViewManager
@end

@implementation H3SourceTextRunManager

RCT_EXPORT_MODULE(H3SourceTextRun)

- (UIView *)view {
  return nil;
}

@end
