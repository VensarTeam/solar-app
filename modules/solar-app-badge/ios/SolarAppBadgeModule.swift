import ExpoModulesCore
import UserNotifications

public class SolarAppBadgeModule: Module {
  public func definition() -> ModuleDefinition {
    Name("SolarAppBadge")

    AsyncFunction("setCount") { (count: Int, promise: Promise) in
      UNUserNotificationCenter.current().setBadgeCount(max(count, 0)) { error in
        if let error {
          promise.reject(error)
        } else {
          promise.resolve()
        }
      }
    }
  }
}
